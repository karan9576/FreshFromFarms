'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { getApiUrl } from '../utils/api';
import { faqs } from '../data/faq';
import { POLICIES } from '../data/policies';
import {
  ArrowRight, ArrowUpRight, Clock, Sprout, Dumbbell, Wheat, BadgeCheck,
  Phone, Mail, ShieldCheck, Check, X, Plus, MapPin, Hand, Flame, Sparkles,
  Leaf as LeafIcon, HeartPulse, DropletOff, FlaskConicalOff, RotateCcw, CalendarClock, Package, Sun, Play, Pause, Camera, ShoppingBag
} from 'lucide-react';
import { useApp } from '../components/AppShell';
import { fallbackCatalog, normalizeProduct } from '../lib/catalog';

// Products come from the database (managed in the admin panel); see src/lib/catalog.js.

// Marketplace brand icons
const AmazonIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M3 17.5C8 20.5 16 20.5 21 15.5" stroke="#FF9900" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M18.5 15L21.5 16L20.5 13.5" fill="#FF9900" stroke="#FF9900" strokeWidth="1"/>
    <path d="M7 7H14C16.2 7 18 8.8 18 11C18 13.2 16.2 15 14 15H7V7Z" fill="#FF9900"/>
  </svg>
);
const FlipkartIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5 4H19L21 9H3L5 4Z" fill="#FFE11B"/>
    <path d="M4 9H20V19C20 20.1 19.1 21 18 21H6C4.9 21 4 20.1 4 19V9Z" fill="#FFE11B"/>
    <path d="M9 12V16M9 12H13M9 14H12" stroke="#2874F0" strokeWidth="2.2" strokeLinecap="round"/>
  </svg>
);
const BlinkitIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect width="24" height="24" rx="6" fill="#F7C600"/>
    <path d="M7 5H13.5C15.4 5 17 6.6 17 8.5C17 9.8 16.3 10.9 15.2 11.5C16.6 12.1 17.5 13.4 17.5 15C17.5 16.9 15.9 18.5 14 18.5H7V5Z" fill="#00A651"/>
  </svg>
);
const FlipkartMinutesIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="13" r="7.5" stroke="#FFE11B" strokeWidth="2"/>
    <path d="M12 9.5V13L14.5 14.5" stroke="#FFE11B" strokeWidth="2" strokeLinecap="round"/>
    <path d="M9 3.5H15" stroke="#FFE11B" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const Leaf = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path d="M2 22C2 22 6 18 12 17C18 16 22 10 22 2C22 2 14 2 8 8C2 14 2 22 2 22Z" fill="#4c8a3f" />
    <path d="M2 22C10 14 16 8 22 2" stroke="#1f4a2a" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

// Rotating circular text badge
const SpinBadge = ({ text, id, className = '' }) => (
  <div className={`ff-spin-badge ${className}`} aria-hidden="true">
    <svg viewBox="0 0 200 200">
      <defs>
        <path id={id} d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
      </defs>
      {/* textLength = circle circumference (2π·78), so the words always fill the ring exactly and never overlap */}
      <text><textPath href={`#${id}`} textLength="488" lengthAdjust="spacing">{text}</textPath></text>
    </svg>
    <span className="ff-spin-core"><Sprout size={28} /></span>
  </div>
);

// Marketplace chip: a real link when we have a store URL, otherwise a non-clickable "coming soon" badge
function MktChip({ href, className, title, children }) {
  if (href && /^https?:\/\//.test(href)) {
    return <a className={`ff-mkt-chip ${className}`} href={href} target="_blank" rel="noopener noreferrer" title={title}>{children}</a>;
  }
  return <span className={`ff-mkt-chip ${className} is-soon`} title={`${title} — coming soon`} aria-disabled="true">{children}</span>;
}

function ProductCard({ product }) {
  const { addToCart } = useApp() || {};
  const [weight, setWeight] = useState(product.defaultWeight || product.variants[0]?.weight);
  const [added, setAdded] = useState(false);
  const variant = product.variants.find((v) => v.weight === weight) || product.variants[0];
  const price = variant?.price || product.price;
  const detailHref = `/product/${product.slug}`;
  const soldOut = product.status === 'out_of_stock';

  const add = () => {
    if (!addToCart || !variant) return;
    addToCart({ id: product.id, slug: product.slug, name: product.name, image: product.image, imgUrl: product.image }, variant.weight, variant.price);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="ff-card" style={{ '--tint': product.tint, '--accent': product.accent }}>
      <Link href={detailHref} className="ff-card-media" aria-label={`View ${product.name}`}>
        {product.status === 'coming_soon' && <span className="ff-card-soon"><Clock size={12} /> Coming soon</span>}
        {soldOut && <span className="ff-card-soon"><Clock size={12} /> Out of stock</span>}
        {product.tagline && <span className="ff-card-tag">{product.tagline}</span>}
        <img src={product.image} alt={product.name} className="ff-card-img" loading="lazy" />
      </Link>

      <div className="ff-card-body">
        <div className="ff-card-head">
          <h3>{product.name}</h3>
          <span className="ff-card-price">
            ₹{price}
            {variant?.mrp > price && <s className="ff-card-mrp">₹{variant.mrp}</s>}
          </span>
        </div>
        <p className="ff-card-desc">{product.desc}</p>

        {product.variants.length > 1 && (
          <div className="ff-weights" role="group" aria-label="Pack size">
            {product.variants.map((v) => (
              <button
                key={v.weight}
                type="button"
                className={`ff-weight ${weight === v.weight ? 'is-active' : ''}`}
                aria-pressed={weight === v.weight}
                onClick={() => setWeight(v.weight)}
              >
                {v.weight}
              </button>
            ))}
          </div>
        )}

        <div className="ff-card-actions">
          {product.available ? (
            <button type="button" className="ff-btn ff-btn-primary" onClick={add}>
              {added ? <><Check size={16} /> Added</> : <><ShoppingBag size={16} /> Add to cart</>}
            </button>
          ) : (
            <button className="ff-btn ff-btn-soon" disabled>
              <Clock size={16} /> {soldOut ? 'Out of stock' : 'Launching soon'}
            </button>
          )}
          <Link href={detailHref} className="ff-icon-btn" aria-label={`Details for ${product.name}`}>
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="ff-mkt">
          <span className="ff-mkt-label">{Object.values(product.links || {}).some(Boolean) ? 'Also on' : 'Coming soon on'}</span>
          <div className="ff-mkt-row">
            <MktChip href={product.links?.amazon} className="is-amazon" title="Amazon"><AmazonIcon /><span>Amazon</span></MktChip>
            <MktChip href={product.links?.flipkart} className="is-flipkart" title="Flipkart"><FlipkartIcon /><span>Flipkart</span></MktChip>
            <MktChip href={product.links?.blinkit} className="is-blinkit" title="Blinkit"><BlinkitIcon /><span>Blinkit</span></MktChip>
            <MktChip href={product.links?.flipkartMinutes} className="is-fkmin" title="Flipkart Minutes"><FlipkartMinutesIcon /><span>Minutes</span></MktChip>
          </div>
        </div>
      </div>
    </article>
  );
}

const marqueeItems = ['100% Natural', 'Raw Bihar Makhana', 'Water Grown', 'No Preservatives', 'Hand Picked', 'Rich in Protein', 'Nothing Added', 'Direct From Farmers'];

// Real photos from our farm partners in Bhagalpur, Bihar (public/farm)
const farmSlides = [
  { src: '/farm/drying-1.webp', caption: 'Seeds laid out to sun-dry at first light' },
  { src: '/farm/drying-2.webp', caption: 'Rows of foxnut seeds drying in the open yard' },
  { src: '/farm/drying-4.webp', caption: 'Turning the seeds so every one dries evenly' },
  { src: '/farm/grading.webp', caption: 'Sieves and baskets used to grade seeds by size' },
  { src: '/farm/drying-3.webp', caption: 'A whole morning of harvest, drying in the sun' },
  { src: '/farm/popped.webp', caption: 'Freshly popped makhana, still warm' },
  { src: '/farm/drying-5.webp', caption: 'The drying yard, Bhagalpur, Bihar' },
  { src: '/farm/store.webp', caption: 'Where the dried seeds rest' }
];

const steps = [
  { icon: Sun, title: 'Sun-dried', text: 'Seeds from the ponds are spread on open yards and dried naturally in the sun.', img: '/farm/drying-2.webp' },
  { icon: Sparkles, title: 'Graded by size', text: 'Hand sieves sort every seed, so each batch pops evenly.', img: '/farm/grading.webp' },
  { icon: Flame, title: 'Heated over fire', text: 'The hard seeds are heated in iron pans over a wood fire and stirred by hand, so they are ready to pop.', img: '/farm/roasting.webp' },
  { icon: Hand, title: 'Popped by hand', text: 'Each hot seed is cracked with a wooden mallet, and pops into a white puff of makhana.', img: '/farm/popped.webp' }
];

const compareRows = [
  ['Never deep-fried', true, false],
  ['No artificial preservatives', true, false],
  ['Naturally rich in protein & fibre', true, false],
  ['Single-origin, traceable crop', true, false],
  ['Seriously satisfying crunch', true, true]
];

// Auto-advancing crossfade slideshow; pauses on hover and while off-screen
function FarmSlideshow({ slides }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (paused || !visible || reduce) return;
    const t = setTimeout(() => setIndex(i => (i + 1) % slides.length), 4500);
    return () => clearTimeout(t);
  }, [index, paused, visible, slides.length]);

  return (
    <div
      ref={ref}
      className={`ff-slides ${paused ? 'is-paused' : ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Photos from the farm"
    >
      {slides.map((s, i) => (
        <img
          key={s.src}
          src={s.src}
          alt={s.caption}
          className={i === index ? 'is-active' : ''}
          loading={i < 2 ? 'eager' : 'lazy'}
          aria-hidden={i !== index}
        />
      ))}
      <div className="ff-slides-bars" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s.src} className={i < index ? 'is-done' : i === index ? 'is-now' : ''} />
        ))}
      </div>
      <div className="ff-slides-caption">
        <span className="ff-live"><Camera size={14} /> Raw from the farm</span>
        <p aria-live="polite">{slides[index].caption}</p>
      </div>
      <div className="ff-slides-nav">
        {slides.map((s, i) => (
          <button key={s.src} type="button" aria-label={`Show photo ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} />
        ))}
      </div>
    </div>
  );
}

function FarmVideo() {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { v.pause(); setPlaying(false); return; }
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => {
      // Phones in power/data-saver mode block autoplay: the play button then shows instead
      if (e.isIntersecting) v.play().catch(() => setPlaying(false));
      else v.pause();
    }, { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => setPlaying(false)); else v.pause();
  };

  return (
    <figure className="ff-video">
      <video ref={ref} width="576" height="1024" src="/farm/popping-hands.mp4" poster="/farm/popping-hands-poster.webp" style={{ objectPosition: "center bottom" }} muted autoPlay loop playsInline preload="metadata" onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} aria-label="Makhana being popped by hand with a wooden mallet" />
      {!playing && (
        <button type="button" className="ff-video-play" onClick={toggle} aria-label="Play video">
          <Play size={28} />
        </button>
      )}
      <figcaption>
        <span className="ff-live is-rec">The making of makhana</span>
        <p>Hot seeds, cracked by hand.</p>
      </figcaption>
      <button type="button" className="ff-video-btn" onClick={toggle} aria-label={playing ? 'Pause video' : 'Play video'}>
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
    </figure>
  );
}

export default function Home({ initialProducts }) {
  const { offer } = useApp() || {};
  const [activeCategory, setActiveCategory] = useState('all');
  const [products, setProducts] = useState(() => (initialProducts?.length ? initialProducts : fallbackCatalog()));
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [packSide, setPackSide] = useState('front');

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setNewsletterLoading(true);
    try {
      const res = await axios.post(`${getApiUrl()}/auth/newsletter`, { email: newsletterEmail });
      alert(res.data.message || 'Subscribed successfully!');
      setNewsletterEmail('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to subscribe to newsletter. Please try again.');
    } finally {
      setNewsletterLoading(false);
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactName || !contactEmail || !contactMessage) return;
    setContactLoading(true);
    try {
      const res = await axios.post(`${getApiUrl()}/auth/contact`, {
        name: contactName, email: contactEmail, phone: contactPhone, message: contactMessage
      });
      alert(res.data.message || 'Thank you! Your message has been sent successfully. We will get back to you shortly.');
      setContactName(''); setContactEmail(''); setContactPhone(''); setContactMessage('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setContactLoading(false);
    }
  };

  // Fetch products from the database on mount
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await axios.get(`${getApiUrl()}/products`);
        if (Array.isArray(res.data) && res.data.length > 0) setProducts(res.data.map(normalizeProduct));
      } catch (err) {
        console.warn('API error fetching products, using local fallback:', err);
      }
    };
    fetchProducts();
  }, []);

  const handleMouseMove = (e) => {
    if (window.innerWidth < 968) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -y * 8, y: x * 10 });
  };

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  const handlePouchClick = (category) => {
    setActiveCategory(category);
    scrollTo('shop');
  };

  // The raw makhana section follows the live product: real price, sizes and stock.
  const rawProduct = products.find((p) => p.slug === 'raw-makhana');

  const filteredProducts = activeCategory === 'all' ? products : products.filter(p => p.category === activeCategory);

  // The five pouches at the top show only the products visible in the admin
  // panel, spread evenly so both sides mirror each other. Left to right the
  // slots are cheese, salted, raw (centre), peri, mint. 1 flavour: all five
  // the same. 2: A B A B A. 3: C B A B C. Raw makhana sits in the centre when
  // it is visible.
  const visiblePacks = products.filter((p) => p && p.image);
  const isRawPack = (p) => /raw|foxnut/i.test(`${p.name || ''} ${p.category || ''}`);
  const orderedPacks = [...visiblePacks.filter(isRawPack), ...visiblePacks.filter((p) => !isRawPack(p))];
  const packFor = (slot) => {
    const n = orderedPacks.length;
    // slot: 0 centre, 1 inner pair, 2 outer pair, 3/4 the right side when 4+ flavours
    if (n === 1) return orderedPacks[0];
    if (n === 2) return orderedPacks[slot === 1 ? 1 : 0];
    if (n === 3) return orderedPacks[slot === 3 ? 1 : slot === 4 ? 2 : slot];
    if (n === 4) return orderedPacks[[0, 1, 3, 2, 3][slot]];
    return orderedPacks[slot];
  };
  // [class, slot]: left side uses slots 1/2, right side mirrors them (3/4 only differ with 4+ flavours)
  const slots = [['p-cheese', 2], ['p-salted', 1], ['p-raw', 0], ['p-peri', 3], ['p-mint', 4]];
  const slotKey = (slot) => (orderedPacks.length >= 4 ? slot : slot === 3 ? 1 : slot === 4 ? 2 : slot);
  const heroPacks = orderedPacks.length
    ? slots.map(([cls, slot]) => {
      const p = packFor(slotKey(slot));
      return {
        cls, img: p.image, alt: cls === 'p-raw' ? `FreshFromFarms ${p.name} pack` : '',
        label: `Shop ${p.name}`,
        onClick: () => handlePouchClick(orderedPacks.length === 1 ? 'all' : (p.category || 'all')),
      };
    })
    : [
      { cls: 'p-mint', img: '/packs/mint.webp', alt: '', label: 'Shop Mint & Lime', onClick: () => handlePouchClick('flavoured') },
      { cls: 'p-cheese', img: '/packs/cheese.webp', alt: '', label: 'Shop Cheese & Herbs', onClick: () => handlePouchClick('flavoured') },
      { cls: 'p-salted', img: '/packs/salted.webp', alt: '', label: 'Shop Salted Makhana', onClick: () => handlePouchClick('salted') },
      { cls: 'p-peri', img: '/packs/periperi.webp', alt: '', label: 'Shop Peri Peri Makhana', onClick: () => handlePouchClick('flavoured') },
      { cls: 'p-raw', img: '/packs/raw.webp', alt: 'FreshFromFarms Foxnuts Makhana 200g pack', label: 'See our Foxnuts Makhana', onClick: () => scrollTo('raw') },
    ];

  const tabs = [['all', 'All'], ['raw', 'Raw'], ['salted', 'Salted'], ['flavoured', 'Flavoured']];

  return (
    <div className="ff-home">
      {/* ================= HERO ================= */}
      <section className="ff-hero">
        <div className="ff-hero-meta">
          <span className="ff-eyebrow is-dark"><span className="ff-dot" /> Nature&apos;s finest · Handpicked · Natural</span>
          <span className="ff-eyebrow is-dark ff-hide-sm"><MapPin size={13} /> From the ponds of Bihar</span>
        </div>

        <div
          className="ff-hero-stage"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        >
          <div className="ff-hero-words" aria-hidden="true">
            <span>Makhana</span>
            <span className="is-outline">Makhana</span>
            <span>Makhana</span>
          </div>

          <div className="ff-hero-pouches" style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}>
            {heroPacks.map(({ cls, img, alt, label, onClick }) => (
              <button key={cls} className={`ff-pouch ${cls}`} onClick={onClick} aria-label={label}><img src={img} alt={alt} /></button>
            ))}
          </div>

          <Leaf className="ff-leaf l1" />
          <Leaf className="ff-leaf l2" />
          <Leaf className="ff-leaf l3" />
          <Leaf className="ff-leaf l4" />

          <SpinBadge id="ffHeroCircle" className="ff-hero-badge" text="Raw makhana • Direct from Bihar • " />
        </div>

        <div className="ff-hero-foot">
          <div className="ff-hero-copy">
            <h1>Bring the nature <em>close to you.</em></h1>
            <p>India&apos;s own superfood, raw and pure. Sourced directly from pristine farms and delivered fresh to your doorstep.</p>
          </div>
          <div className="ff-hero-cta">
            <button className="ff-btn ff-btn-primary" onClick={() => scrollTo('shop')}>
              Shop makhana <ArrowRight size={18} />
            </button>
            <button className="ff-btn ff-btn-ghost" onClick={() => scrollTo('story')}>
              Our story
            </button>
          </div>
        </div>
      </section>

      {/* ================= MARQUEE ================= */}
      <div className="ff-marquee" aria-hidden="true">
        <div className="ff-marquee-track">
          {[...marqueeItems, ...marqueeItems].map((t, i) => (
            <span key={i}>{t} <Sprout size={18} /></span>
          ))}
        </div>
      </div>

      {/* ================= FEATURED: RAW FOXNUTS ================= */}
      <section className="ff-section ff-feature" id="raw">
        <div className="ff-wrap ff-feature-grid">
          <div className="ff-feature-media">
            <div className={`ff-flip ${packSide === 'back' ? 'is-back' : ''}`}>
              <img className="ff-flip-front" src="/packs/raw.webp" alt="FreshFromFarms Foxnuts Makhana pack, front" />
              <img className="ff-flip-back" src="/packs/raw-back.webp" alt="FreshFromFarms Foxnuts Makhana pack, back with nutrition facts" />
            </div>
            <div className="ff-flip-toggle" role="group" aria-label="Pack side">
              <button className={packSide === 'front' ? 'is-active' : ''} onClick={() => setPackSide('front')}>Front</button>
              <button className={packSide === 'back' ? 'is-active' : ''} onClick={() => setPackSide('back')}><RotateCcw size={14} /> Back</button>
            </div>
          </div>

          <div className="ff-feature-copy">
            <span className="ff-eyebrow is-dark">Our first harvest</span>
            <h2 className="ff-h2">Foxnuts Makhana. <em>Nature&apos;s finest.</em></h2>
            <p className="ff-lead">Carefully sourced from trusted farms where quality meets tradition. Naturally grown and minimally processed to retain their purity, crunch and nutrition: a wholesome snack for a healthy lifestyle.</p>

            <ul className="ff-claims">
              <li><span><LeafIcon size={18} /></span>Plant protein</li>
              <li><span><HeartPulse size={18} /></span>Guilt-free snack</li>
              <li><span><DropletOff size={18} /></span>Cholesterol free</li>
              <li><span><FlaskConicalOff size={18} /></span>Chemical free</li>
            </ul>

            <div className="ff-stats">
              <div><strong>350</strong><span>kcal</span><em>Energy</em></div>
              <div><strong>9.7<small>g</small></strong><em>Protein</em></div>
              <div><strong>0<small>g</small></strong><em>Added sugar</em></div>
              <div><strong>0.1<small>g</small></strong><em>Total fat</em></div>
            </div>
            <p className="ff-stats-note">Per 100 g, approximate values. Serving size 25 g.</p>

            <div className="ff-facts">
              <div><Package size={16} /><span><strong>Pack sizes</strong> {rawProduct?.variants.map((v) => v.weight).join(' · ') || '200g'}</span></div>
              <div><Sprout size={16} /><span><strong>Ingredients</strong> 100% Foxnuts (Makhana)</span></div>
              <div><CalendarClock size={16} /><span><strong>Best before</strong> 180 days from packaging</span></div>
            </div>

            <div className="ff-feature-actions">
              {rawProduct?.available ? (
                <Link href="/product/raw-makhana" className="ff-btn ff-btn-primary"><ShoppingBag size={16} /> Buy now from ₹{Math.min(...rawProduct.variants.map((v) => v.price))}</Link>
              ) : (
                <>
                  <button className="ff-btn ff-btn-soon" disabled><Clock size={16} /> {rawProduct?.status === 'out_of_stock' ? 'Out of stock' : 'Launching soon'}</button>
                  {rawProduct && <Link href="/product/raw-makhana" className="ff-btn ff-btn-ghost">Full details <ArrowUpRight size={18} /></Link>}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================= SHOP ================= */}
      <section className="ff-section ff-shop" id="shop">
        <div className="ff-wrap">
          <div className="ff-shop-head">
            <div>
              <span className="ff-eyebrow is-dark">The collection</span>
              <h2 className="ff-h2">Pick your <em>crunch.</em></h2>
              <p className="ff-lead">Our pure Foxnuts Makhana comes first. Roasted &amp; seasoned flavours are on their way.</p>
            </div>
            <div className="ff-tabs" role="tablist" aria-label="Filter products">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={activeCategory === key}
                  className={`ff-tab ${activeCategory === key ? 'is-active' : ''}`}
                  onClick={() => setActiveCategory(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="ff-grid">
            {filteredProducts.map(product => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* ================= WHY / BENTO ================= */}
      <section className="ff-section ff-why" id="why">
        <div className="ff-wrap">
          <div className="ff-center-head">
            <span className="ff-eyebrow is-dark">Why makhana</span>
            <h2 className="ff-h2">Small seed. <em>Serious goodness.</em></h2>
          </div>

          <div className="ff-bento">
            <div className="ff-tile t-photo">
              <img src="/makhana.png" alt="Makhana fox nuts" loading="lazy" />
              <div className="ff-tile-overlay">
                <span className="ff-eyebrow">Superfood</span>
                <h3>A snack that grows in water.</h3>
                <p>Puffed seeds of the Euryale ferox water lily, grown in the ponds of Bihar.</p>
              </div>
            </div>
            <div className="ff-tile t-lime">
              <span className="ff-tile-icon"><Dumbbell size={22} /></span>
              <h3>Protein-packed</h3>
              <p>Rich in protein, calcium and iron to keep you going between meals.</p>
            </div>
            <div className="ff-tile t-cream">
              <span className="ff-tile-icon"><Wheat size={22} /></span>
              <h3>Fibre for fullness</h3>
              <p>Naturally rich in dietary fibre, with a low glycemic index.</p>
            </div>
            <div className="ff-tile t-forest">
              <div>
                <span className="ff-tile-icon is-light"><BadgeCheck size={22} /></span>
                <h3>Straight from Bihar</h3>
                <p>Grown in the ponds of Bihar and packed in Bhagalpur, close to where it is harvested.</p>
              </div>
              <SpinBadge id="ffTileCircle" className="ff-tile-badge" text="Grown in Bihar • Packed in Bihar • " />
            </div>
            <div className="ff-tile t-terra">
              <span className="ff-tile-icon is-light"><Sprout size={22} /></span>
              <h3>Nothing artificial</h3>
              <p>No preservatives, no additives. Just the seed, popped by hand.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FARM / MAKING OF ================= */}
      <section className="ff-section ff-farm" id="story">
        <div className="ff-wrap">
          <div className="ff-farm-head">
            <span className="ff-eyebrow">Raw from the farm</span>
            <h2 className="ff-h2 is-light">This is where your makhana <em>comes from.</em></h2>
            <p>No studio, no filters. Real photos from the drying yards and popping sheds of our farm partners in Bhagalpur, Bihar.</p>
          </div>

          <div className="ff-farm-media is-photos-only">
            <FarmSlideshow slides={farmSlides} />
          </div>

          <div className="ff-making">
            <h3 className="ff-making-title">The making of makhana</h3>
            <ol className="ff-making-steps">
              {steps.map(({ icon: Icon, title, text, img }, i) => (
                <li key={title} className="ff-making-step">
                  <div className="ff-making-img"><img src={img} alt={title} loading="lazy" /></div>
                  <span className="ff-step-num">0{i + 1}</span>
                  <h4><Icon size={18} /> {title}</h4>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ================= COMPARE ================= */}
      <section className="ff-section ff-compare">
        <div className="ff-wrap ff-compare-grid">
          <div>
            <span className="ff-eyebrow is-dark">Snack swap</span>
            <h2 className="ff-h2">Same crunch. <em>Better choice.</em></h2>
            <p className="ff-lead">Makhana scratches the same itch as a bag of chips, without the deep fryer. Here&apos;s how it stacks up.</p>
            <button className="ff-btn ff-btn-dark" onClick={() => scrollTo('shop')}>
              Make the swap <ArrowRight size={18} />
            </button>
          </div>

          <div className="ff-table" role="table" aria-label="Makhana compared to typical fried chips">
            <div className="ff-tr ff-th" role="row">
              <span role="columnheader"></span>
              <span role="columnheader" className="is-us">FreshFromFarms</span>
              <span role="columnheader">Fried chips</span>
            </div>
            {compareRows.map(([label, us, them]) => (
              <div className="ff-tr" role="row" key={label}>
                <span role="cell">{label}</span>
                <span role="cell" className="is-us">{us ? <Check size={18} /> : <X size={18} />}</span>
                <span role="cell" className={them ? 'is-yes' : 'is-no'}>{them ? <Check size={18} /> : <X size={18} />}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section className="ff-section ff-faq" id="faq">
        <div className="ff-wrap ff-faq-grid">
          <div>
            <span className="ff-eyebrow is-dark">FAQ</span>
            <h2 className="ff-h2">Questions, <em>answered.</em></h2>
            <p className="ff-lead">Can&apos;t find what you&apos;re looking for? <a href="#contact" onClick={(e) => { e.preventDefault(); scrollTo('contact'); }}>Get in touch</a> and we&apos;ll reply fast.</p>
          </div>
          <div className="ff-faq-list">
            {faqs.map((f, i) => (
              <details key={f.q} className="ff-faq-item" open={i === 0}>
                <summary>
                  <span>{f.q}</span>
                  <span className="ff-faq-icon"><Plus size={18} /></span>
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ================= NEWSLETTER CTA ================= */}
      <section className="ff-section ff-cta-wrap">
        <div className="ff-wrap">
          <div className="ff-cta">
            <img src="/packs/salted.webp" alt="" className="ff-cta-pouch c1" aria-hidden="true" />
            <img src="/packs/raw.webp" alt="" className="ff-cta-pouch c2" aria-hidden="true" />
            <div className="ff-cta-copy">
              <span className="ff-eyebrow">Join the fresh farm</span>
              <h2>Taste the crunch of nature. <em>{offer ? `Get ${offer.short}.` : 'Stay in the loop.'}</em></h2>
              <p>Subscribe for seasonal harvest deals, recipe ideas and healthy snacking guides{offer ? `, plus ${offer.label}` : ''}.</p>
              <form className="ff-subscribe" onSubmit={handleNewsletterSubmit}>
                <label htmlFor="ff-news-email" className="ff-sr">Email address</label>
                <input
                  id="ff-news-email"
                  type="email"
                  placeholder="you@example.com"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  required
                  disabled={newsletterLoading}
                />
                <button type="submit" disabled={newsletterLoading}>
                  {newsletterLoading ? 'Joining…' : <>{offer ? 'Get my code' : 'Subscribe'} <ArrowRight size={16} /></>}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* ================= CONTACT ================= */}
      <section className="ff-section ff-contact" id="contact">
        <div className="ff-wrap ff-contact-grid">
          <div className="ff-contact-info">
            <span className="ff-eyebrow is-dark">Get in touch</span>
            <h2 className="ff-h2">We&apos;d love to <em>hear from you.</em></h2>
            <p className="ff-lead">Questions about our harvest, bulk orders or the range? Sourced straight from the farms of India, we&apos;re here to help.</p>

            <div className="ff-contact-cards">
              <div className="ff-ccard">
                <span className="ff-ccard-icon"><Phone size={18} /></span>
                <div>
                  <h4>Call / WhatsApp</h4>
                  <a href="tel:+919870415174">+91 98704 15174</a>
                  <a href="tel:+919576600246">+91 95766 00246</a>
                </div>
              </div>
              <div className="ff-ccard">
                <span className="ff-ccard-icon"><Mail size={18} /></span>
                <div>
                  <h4>Email support</h4>
                  <a href="mailto:care.freshfromfarms@gmail.com">care.freshfromfarms@gmail.com</a>
                </div>
              </div>
              <div className="ff-ccard is-wide">
                <span className="ff-ccard-icon"><ShieldCheck size={18} /></span>
                <div>
                  <h4>Compliance & registrations</h4>
                  <div className="ff-reg"><img src="/fssai.png" alt="FSSAI" /> <span><strong>FSSAI Licence No:</strong> 20426121001137</span></div>
                  <div className="ff-reg"><img src="/gst.png" alt="GST" /> <span><strong>GST Registration No:</strong> 10ACJFA8885A1ZL</span></div>
                </div>
              </div>
            </div>
          </div>

          <div className="ff-form-card">
            <h3>Send a message</h3>
            <form onSubmit={handleContactSubmit}>
              <div className="ff-field-row">
                <div className="ff-field">
                  <label htmlFor="contact-name">Full name</label>
                  <input type="text" id="contact-name" placeholder="Your name" value={contactName} onChange={(e) => setContactName(e.target.value)} required disabled={contactLoading} />
                </div>
                <div className="ff-field">
                  <label htmlFor="contact-email">Email</label>
                  <input type="email" id="contact-email" placeholder="you@example.com" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required disabled={contactLoading} />
                </div>
              </div>
              <div className="ff-field">
                <label htmlFor="contact-phone">Phone (for a call back)</label>
                <input type="tel" id="contact-phone" placeholder="+91 99999 99999" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} disabled={contactLoading} />
                <span className="ff-hint"><Clock size={13} /> We respond to call back requests within 1 hour!</span>
              </div>
              <div className="ff-field">
                <label htmlFor="contact-message">Message</label>
                <textarea id="contact-message" rows="4" placeholder="How can we help you?" value={contactMessage} onChange={(e) => setContactMessage(e.target.value)} required disabled={contactLoading}></textarea>
              </div>
              <button type="submit" className="ff-btn ff-btn-primary ff-btn-block" disabled={contactLoading}>
                {contactLoading ? 'Sending…' : <>Send message <ArrowRight size={18} /></>}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="ff-footer">
        <div className="ff-wrap">
          <div className="ff-footer-grid">
            <div className="ff-footer-brand">
              <Link href="/" className="ff-footer-logo" aria-label="FreshFromFarms home"><img src="/brand/logo-white.webp" alt="FreshFromFarms — Nature's Finest" /></Link>
              <p>Direct-to-consumer premium raw Makhana (Fox Nuts), sourced straight from the farms of Bihar.</p>
              <button className="ff-btn ff-btn-lime" onClick={() => scrollTo('shop')}>Shop the range <ArrowRight size={16} /></button>
            </div>
            <div className="ff-footer-col">
              <h4>Explore</h4>
              <a href="#shop">Shop</a>
              <a href="#story">Our story</a>
              <a href="#why">Why makhana</a>
              <a href="#faq">FAQ</a>
              <Link href="/my-orders">Track orders</Link>
              {POLICIES.map((p) => <Link key={p.href} href={p.href}>{p.label}</Link>)}
            </div>
            <div className="ff-footer-col">
              <h4>Flavours</h4>
              {products.map(p => (
                <Link key={p.slug} href={`/product/${p.slug}`}>{p.name}</Link>
              ))}
            </div>
            <div className="ff-footer-col">
              <h4>Contact</h4>
              <a href="tel:+919870415174">+91 98704 15174</a>
              <a href="tel:+919576600246">+91 95766 00246</a>
              <a href="mailto:care.freshfromfarms@gmail.com">care.freshfromfarms@gmail.com</a>
              <span className="ff-footer-reg"><img src="/fssai.png" alt="FSSAI" /> 20426121001137</span>
              <span className="ff-footer-reg"><img src="/gst.png" alt="GST" /> 10ACJFA8885A1ZL</span>
            </div>
          </div>

          <div className="ff-wordmark" aria-hidden="true">FreshFromFarms</div>

          <div className="ff-footer-bottom">
            <span>© 2026 FreshFromFarms. All rights reserved.</span>
            <span>Sourced in Bihar, India.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
