'use client';

import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '../ui/Bits';
import { ConfirmDialog } from '../ui/Overlay';
import { useToast } from '../ui/Toast';
import { adminApi, errorMessage, statusCode } from '../lib/api';
import { inr } from '../lib/format';
import ProductForm from './ProductForm';

export default function Products({ products, setProducts, loading }) {
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, product = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const q = query.trim().toLowerCase();
  const list = products.filter((p) => !q || `${p.name} ${p.flavour}`.toLowerCase().includes(q));

  const save = async (body) => {
    try {
      if (editing?._id) {
        const updated = await adminApi.updateProduct(editing._id, body);
        setProducts((ps) => ps.map((p) => (p._id === updated._id ? updated : p)));
        notify('Product updated');
      } else {
        const created = await adminApi.createProduct(body);
        setProducts((ps) => [created, ...ps]);
        notify('Product added');
      }
      return true;
    } catch (err) {
      notify(statusCode(err) === 404 ? 'Editing needs the latest backend deploy' : errorMessage(err), 'error');
      return false;
    }
  };

  const toggleStock = async (p) => {
    const next = !(p.inStock !== false);
    setProducts((ps) => ps.map((x) => (x._id === p._id ? { ...x, inStock: next } : x)));
    try {
      await adminApi.updateProduct(p._id, { inStock: next });
      notify(next ? `${p.name} is in stock` : `${p.name} marked out of stock`);
    } catch (err) {
      setProducts((ps) => ps.map((x) => (x._id === p._id ? { ...x, inStock: !next } : x)));
      notify(statusCode(err) === 404 ? 'Stock toggle needs the latest backend deploy' : errorMessage(err), 'error');
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteProduct(deleting._id);
      setProducts((ps) => ps.filter((p) => p._id !== deleting._id));
      notify('Product deleted');
      setDeleting(null);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-stack">
      <div className="adm-filterbar">
        <label className="adm-search">
          <Search size={16} />
          <input type="search" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button type="button" className="adm-btn" onClick={() => setEditing({})}><Plus size={16} /> Add product</button>
      </div>

      {loading ? <Card><Skeleton rows={4} /></Card> : list.length === 0 ? (
        <Card>
          <EmptyState
            title={products.length ? 'No products match' : 'No products in the catalogue'}
            text={products.length ? 'Try a different search.' : 'The store is showing its built-in product list. Add products here to manage them from the database.'}
            action={!products.length && <button type="button" className="adm-btn" onClick={() => setEditing({})}><Plus size={16} /> Add your first product</button>}
          />
        </Card>
      ) : (
        <div className="adm-products">
          {list.map((p) => {
            const inStock = p.inStock !== false;
            return (
              <article key={p._id} className={`adm-product ${inStock ? '' : 'is-off'}`}>
                <div className="adm-product-img">
                  {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span>No image</span>}
                  <span className="adm-product-flavour">{p.flavour}</span>
                </div>
                <div className="adm-product-body">
                  <div className="adm-row-between">
                    <h4>{p.name}</h4>
                    <strong>{inr(p.price)}</strong>
                  </div>
                  <p className="adm-clamp">{p.description}</p>
                  <div className="adm-row-between adm-product-foot">
                    <label className="adm-switch-row is-small">
                      <input type="checkbox" className="adm-switch" checked={inStock} onChange={() => toggleStock(p)} aria-label={`${p.name} in stock`} />
                      <span>{inStock ? 'In stock' : 'Out of stock'}</span>
                    </label>
                    <div className="adm-actions">
                      <button type="button" className="adm-icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil size={15} /></button>
                      <button type="button" className="adm-icon-btn is-danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProductForm open={editing !== null} product={editing?._id ? editing : null} onClose={() => setEditing(null)} onSave={save} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete product?"
        message={deleting ? `“${deleting.name}” will be removed from the catalogue. This can't be undone.` : ''}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </div>
  );
}
