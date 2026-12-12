'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Clock, ShoppingBag } from 'lucide-react';
import { Drawer } from '../ui/Overlay';
import ImagePicker from '../ui/ImagePicker';
import { FLAVOURS, PRODUCT_STATUSES } from '../lib/status';
import { imgSrc } from '../lib/image';

const EMPTY = {
  name: '', slug: '', flavour: 'Raw', tagline: '', description: '', details: '', highlights: '',
  variants: [{ weight: '100g', price: '', mrp: '' }], defaultWeight: '100g',
  imageUrl: '', backImageUrl: '', tint: '#ece5d6', accent: '#0f3b26',
  status: 'coming_soon', visible: true, rating: '', reviewsCount: '',
  links: { amazon: '', flipkart: '', blinkit: '', flipkartMinutes: '' },
};

const toForm = (p) => ({
  ...EMPTY,
  ...p,
  variants: (p.variants?.length ? p.variants : [{ weight: '100g', price: p.price }]).map((v) => ({ weight: v.weight, price: String(v.price ?? ''), mrp: v.mrp ? String(v.mrp) : '' })),
  links: { ...EMPTY.links, ...(p.links || {}) },
  rating: p.rating ?? '',
  reviewsCount: p.reviewsCount ?? '',
  status: p.status || (p.inStock ? 'available' : 'coming_soon'),
  visible: p.visible !== false,
});

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'At least 2 characters';
  if (f.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug)) e.slug = 'Lowercase letters, numbers and dashes';
  if (f.description.trim().length < 5) e.description = 'At least 5 characters';
  const seen = new Set();
  f.variants.forEach((v, i) => {
    const w = v.weight.replace(/\s+/g, '').toLowerCase();
    if (!/^\d+(\.\d+)?(g|kg)$/.test(w)) e[`v${i}`] = 'Use 50g, 100g or 1kg';
    else if (seen.has(w)) e[`v${i}`] = 'Listed twice';
    else if (!(Number(v.price) > 0)) e[`v${i}`] = 'Enter a price';
    else if (v.mrp !== '' && Number(v.mrp) < Number(v.price)) e[`v${i}`] = 'MRP below price';
    seen.add(w);
  });
  Object.entries(f.links).forEach(([k, v]) => { if (v && !/^https:\/\/\S+$/.test(v)) e[`l_${k}`] = 'Must start with https://'; });
  if (f.rating !== '' && !(Number(f.rating) >= 0 && Number(f.rating) <= 5)) e.rating = '0 to 5';
  return e;
}

export default function ProductEditor({ open, product, onClose, onSave, notify }) {
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setF(product ? toForm(product) : EMPTY); setErrors({}); }
  }, [open, product]);

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const field = (k) => ({ value: f[k], onChange: (e) => set(k, e.target.value), 'aria-invalid': !!errors[k] });
  const setVariant = (i, k, v) => setF((x) => ({ ...x, variants: x.variants.map((row, j) => (j === i ? { ...row, [k]: v } : row)) }));

  const submit = async (ev) => {
    ev?.preventDefault();
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) { notify?.('Please fix the highlighted fields', 'error'); return; }
    setSaving(true);
    const variants = f.variants.map((v) => ({ weight: v.weight.replace(/\s+/g, ''), price: Number(v.price), ...(v.mrp !== '' ? { mrp: Number(v.mrp) } : {}) }));
    const ok = await onSave({
      name: f.name.trim(), ...(f.slug ? { slug: f.slug } : {}), flavour: f.flavour, tagline: f.tagline.trim(),
      description: f.description.trim(), details: f.details.trim(), highlights: f.highlights.trim(),
      variants, defaultWeight: variants.some((v) => v.weight === f.defaultWeight) ? f.defaultWeight : variants[0].weight,
      imageUrl: f.imageUrl, backImageUrl: f.backImageUrl, tint: f.tint, accent: f.accent,
      status: f.status, visible: f.visible, links: f.links,
      rating: f.rating === '' ? null : Number(f.rating), reviewsCount: f.reviewsCount === '' ? null : Number(f.reviewsCount),
    });
    setSaving(false);
    if (ok) onClose();
  };

  const preview = f.variants.find((v) => v.weight === f.defaultWeight) || f.variants[0];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size="xl"
      title={product ? `Edit ${product.name}` : 'New product'}
      subtitle={product?.slug ? `freshfromfarms.shop/product/${product.slug}` : 'Changes are saved to the database and appear on the store within a minute.'}
      footer={(
        <>
          <button type="button" className="adm-btn is-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="adm-product-form" className="adm-btn" disabled={saving}>{saving ? 'Saving…' : product ? 'Save changes' : 'Create product'}</button>
        </>
      )}
    >
      <div className="adm-editor">
        <form id="adm-product-form" className="adm-form" onSubmit={submit} noValidate>
          <fieldset className="adm-fieldset">
            <legend>Basics</legend>
            <label className="adm-field">
              <span>Name</span>
              <input {...field('name')} placeholder="Salted Makhana" />
              {errors.name && <em>{errors.name}</em>}
            </label>
            <div className="adm-field-row">
              <label className="adm-field">
                <span>Flavour</span>
                <select {...field('flavour')}>{FLAVOURS.map((x) => <option key={x}>{x}</option>)}</select>
              </label>
              <label className="adm-field">
                <span>Badge <small>(optional)</small></span>
                <input {...field('tagline')} placeholder="Classic" maxLength={40} />
              </label>
            </div>
            <label className="adm-field">
              <span>Short description <small>(shop card)</small></span>
              <textarea rows={2} maxLength={400} {...field('description')} />
              {errors.description && <em>{errors.description}</em>}
            </label>
            <label className="adm-field">
              <span>Full description <small>(product page)</small></span>
              <textarea rows={4} maxLength={3000} {...field('details')} />
            </label>
            <label className="adm-field">
              <span>Key nutrition <small>(optional)</small></span>
              <input {...field('highlights')} placeholder="High protein, rich in calcium" maxLength={300} />
            </label>
          </fieldset>

          <fieldset className="adm-fieldset">
            <legend>Availability</legend>
            <div className="adm-radio-cards" role="radiogroup" aria-label="Availability">
              {PRODUCT_STATUSES.map((s) => (
                <label key={s.value} className={`adm-radio-card ${f.status === s.value ? 'is-active' : ''}`}>
                  <input type="radio" name="status" value={s.value} checked={f.status === s.value} onChange={() => set('status', s.value)} />
                  <strong>{s.label}</strong>
                  <small>{s.hint}</small>
                </label>
              ))}
            </div>
            <label className="adm-switch-row">
              <input type="checkbox" className="adm-switch" checked={f.visible} onChange={(e) => set('visible', e.target.checked)} />
              <span>Show on the store</span>
            </label>
          </fieldset>

          <fieldset className="adm-fieldset">
            <legend>Pack sizes &amp; prices</legend>
            <div className="adm-variants">
              <div className="adm-variants-head"><span>Size</span><span>Price ₹</span><span>MRP ₹ <small>(optional)</small></span><span>Default</span><span /></div>
              {f.variants.map((v, i) => (
                <div key={i} className="adm-variant">
                  <input aria-label="Pack size" value={v.weight} onChange={(e) => setVariant(i, 'weight', e.target.value)} placeholder="100g" />
                  <input aria-label="Price" type="number" min="1" inputMode="numeric" value={v.price} onChange={(e) => setVariant(i, 'price', e.target.value)} />
                  <input aria-label="MRP" type="number" min="1" inputMode="numeric" value={v.mrp} onChange={(e) => setVariant(i, 'mrp', e.target.value)} />
                  <input aria-label="Default pack size" type="radio" name="defaultWeight" checked={f.defaultWeight === v.weight} onChange={() => set('defaultWeight', v.weight)} />
                  <button type="button" className="adm-icon-btn is-danger" aria-label={`Remove ${v.weight}`} disabled={f.variants.length === 1} onClick={() => setF((x) => ({ ...x, variants: x.variants.filter((_, j) => j !== i) }))}><Trash2 size={15} /></button>
                  {errors[`v${i}`] && <em className="adm-variant-err">{errors[`v${i}`]}</em>}
                </div>
              ))}
            </div>
            {f.variants.length < 8 && (
              <button type="button" className="adm-btn is-ghost is-sm" onClick={() => setF((x) => ({ ...x, variants: [...x.variants, { weight: '', price: '', mrp: '' }] }))}>
                <Plus size={14} /> Add pack size
              </button>
            )}
            <p className="adm-hint">Checkout charges these prices — they're read from the database, not the browser.</p>
          </fieldset>

          <fieldset className="adm-fieldset">
            <legend>Images &amp; colours</legend>
            <div className="adm-field-row">
              <ImagePicker label="Front of pack" value={f.imageUrl} onChange={(v) => set('imageUrl', v)} notify={notify} />
              <ImagePicker label="Back of pack (optional)" value={f.backImageUrl} onChange={(v) => set('backImageUrl', v)} notify={notify} />
            </div>
            <div className="adm-field-row">
              <label className="adm-field adm-color">
                <span>Card background</span>
                <span className="adm-color-input"><input type="color" value={f.tint} onChange={(e) => set('tint', e.target.value)} /><code>{f.tint}</code></span>
              </label>
              <label className="adm-field adm-color">
                <span>Accent (price, buttons)</span>
                <span className="adm-color-input"><input type="color" value={f.accent} onChange={(e) => set('accent', e.target.value)} /><code>{f.accent}</code></span>
              </label>
            </div>
          </fieldset>

          <fieldset className="adm-fieldset">
            <legend>Marketplace links</legend>
            <p className="adm-hint">Leave empty to show &ldquo;coming soon&rdquo;.</p>
            {[['amazon', 'Amazon'], ['flipkart', 'Flipkart'], ['blinkit', 'Blinkit'], ['flipkartMinutes', 'Flipkart Minutes']].map(([k, l]) => (
              <label key={k} className="adm-field is-inline">
                <span>{l}</span>
                <input value={f.links[k]} onChange={(e) => set('links', { ...f.links, [k]: e.target.value.trim() })} placeholder="https://…" aria-invalid={!!errors[`l_${k}`]} />
                {errors[`l_${k}`] && <em>{errors[`l_${k}`]}</em>}
              </label>
            ))}
          </fieldset>

          <fieldset className="adm-fieldset">
            <legend>Advanced</legend>
            <div className="adm-field-row">
              <label className="adm-field">
                <span>Web address</span>
                <input value={f.slug} onChange={(e) => set('slug', e.target.value.toLowerCase())} placeholder="made from the name" aria-invalid={!!errors.slug} />
                {errors.slug && <em>{errors.slug}</em>}
              </label>
              <label className="adm-field">
                <span>Rating <small>(0–5)</small></span>
                <input type="number" step="0.1" min="0" max="5" {...field('rating')} />
                {errors.rating && <em>{errors.rating}</em>}
              </label>
              <label className="adm-field">
                <span>Reviews</span>
                <input type="number" min="0" {...field('reviewsCount')} />
              </label>
            </div>
            {product?.slug && f.slug !== product.slug && <p className="adm-hint is-warn">Changing the web address breaks old links to this product.</p>}
          </fieldset>
        </form>

        <aside className="adm-preview" aria-label="Store preview">
          <span className="adm-preview-label">Store preview</span>
          <div className="adm-preview-card" style={{ '--tint': f.tint, '--accent': f.accent }}>
            <div className="adm-preview-media">
              {f.status !== 'available' && <span className="adm-preview-soon"><Clock size={11} /> {f.status === 'out_of_stock' ? 'Out of stock' : 'Coming soon'}</span>}
              {f.tagline && <span className="adm-preview-tag">{f.tagline}</span>}
              {f.imageUrl ? <img src={imgSrc(f.imageUrl)} alt="" /> : <span className="adm-muted">No image</span>}
            </div>
            <div className="adm-preview-body">
              <div className="adm-row-between"><strong>{f.name || 'Product name'}</strong><b>₹{preview?.price || '—'}</b></div>
              <p>{f.description || 'Short description'}</p>
              <div className="adm-preview-sizes">{f.variants.map((v, i) => <span key={i} className={v.weight === f.defaultWeight ? 'is-on' : ''}>{v.weight || '?'}</span>)}</div>
              <span className={`adm-preview-btn ${f.status === 'available' ? '' : 'is-off'}`}>
                {f.status === 'available' ? <><ShoppingBag size={14} /> Add to cart</> : <><Clock size={14} /> {f.status === 'out_of_stock' ? 'Out of stock' : 'Launching soon'}</>}
              </span>
            </div>
          </div>
          {!f.visible && <p className="adm-hint is-warn">Hidden — customers won't see this product.</p>}
        </aside>
      </div>
    </Drawer>
  );
}
