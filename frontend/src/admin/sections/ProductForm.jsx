'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Overlay';
import { FLAVOURS } from '../lib/status';

const EMPTY = { name: '', flavour: 'Raw', price: '', description: '', imageUrl: '', inStock: true };

export default function ProductForm({ open, product, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(product ? { ...EMPTY, ...product, price: String(product.price ?? '') } : EMPTY);
      setErrors({});
    }
  }, [open, product]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'At least 2 characters';
    const p = Number(form.price);
    if (!p || p <= 0) e.price = 'Enter a price above 0';
    if (form.description.trim().length < 5) e.description = 'At least 5 characters';
    if (form.imageUrl && !/^(https:\/\/|\/(?!\/))\S+$/.test(form.imageUrl.trim())) e.imageUrl = 'Use https://… or a site path like /packs/raw.webp';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const ok = await onSave({
      name: form.name.trim(),
      flavour: form.flavour,
      price: Number(form.price),
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim() || undefined,
      inStock: !!form.inStock,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Edit product' : 'Add product'}
      footer={(
        <>
          <button type="button" className="adm-btn is-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="adm-product-form" className="adm-btn" disabled={saving}>{saving ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button>
        </>
      )}
    >
      <form id="adm-product-form" className="adm-form" onSubmit={submit} noValidate>
        <label className="adm-field">
          <span>Name</span>
          <input value={form.name} onChange={set('name')} placeholder="Foxnuts Makhana 200g" aria-invalid={!!errors.name} />
          {errors.name && <em>{errors.name}</em>}
        </label>
        <div className="adm-field-row">
          <label className="adm-field">
            <span>Flavour</span>
            <select value={form.flavour} onChange={set('flavour')}>
              {FLAVOURS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label className="adm-field">
            <span>Price (₹)</span>
            <input type="number" min="1" step="1" inputMode="numeric" value={form.price} onChange={set('price')} aria-invalid={!!errors.price} />
            {errors.price && <em>{errors.price}</em>}
          </label>
        </div>
        <label className="adm-field">
          <span>Description</span>
          <textarea rows={3} value={form.description} onChange={set('description')} aria-invalid={!!errors.description} />
          {errors.description && <em>{errors.description}</em>}
        </label>
        <div className="adm-field-row is-image">
          <label className="adm-field">
            <span>Image URL <small>(optional)</small></span>
            <input value={form.imageUrl} onChange={set('imageUrl')} placeholder="/packs/raw.webp" aria-invalid={!!errors.imageUrl} />
            {errors.imageUrl && <em>{errors.imageUrl}</em>}
          </label>
          <div className="adm-img-preview">
            {form.imageUrl && !errors.imageUrl ? <img src={form.imageUrl} alt="" /> : <span>Preview</span>}
          </div>
        </div>
        <label className="adm-switch-row">
          <input type="checkbox" className="adm-switch" checked={!!form.inStock} onChange={set('inStock')} />
          <span>In stock and visible for ordering</span>
        </label>
      </form>
    </Modal>
  );
}
