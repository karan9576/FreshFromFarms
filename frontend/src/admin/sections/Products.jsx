'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, ArrowUp, ArrowDown, ExternalLink, EyeOff } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '../ui/Bits';
import { ConfirmDialog } from '../ui/Overlay';
import { useToast } from '../ui/Toast';
import { adminApi, errorMessage } from '../lib/api';
import { inr } from '../lib/format';
import { imgSrc } from '../lib/image';
import { PRODUCT_STATUSES, productStatus } from '../lib/status';
import ProductEditor from './ProductEditor';

const statusOf = (p) => p.status || (p.inStock ? 'available' : 'coming_soon');

export default function Products({ products, setProducts, loading }) {
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null); // null closed · {} new · product
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    const c = { all: products.length, hidden: 0 };
    products.forEach((p) => { c[statusOf(p)] = (c[statusOf(p)] || 0) + 1; if (p.visible === false) c.hidden += 1; });
    return c;
  }, [products]);

  const q = query.trim().toLowerCase();
  const list = products.filter((p) => (
    (filter === 'all' || (filter === 'hidden' ? p.visible === false : statusOf(p) === filter))
    && (!q || `${p.name} ${p.flavour} ${p.slug}`.toLowerCase().includes(q))
  ));
  const canReorder = filter === 'all' && !q;

  const replace = (updated) => setProducts((ps) => ps.map((p) => (p._id === updated._id ? updated : p)));

  // Optimistic quick edits (status, visibility), rolled back on failure
  const patch = async (p, body, message) => {
    replace({ ...p, ...body });
    try {
      replace(await adminApi.updateProduct(p._id, body));
      notify(message);
    } catch (err) {
      replace(p);
      notify(errorMessage(err), 'error');
    }
  };

  const save = async (body) => {
    try {
      if (editing?._id) {
        replace(await adminApi.updateProduct(editing._id, body));
        notify('Saved — the store updates within a minute');
      } else {
        const created = await adminApi.createProduct(body);
        setProducts((ps) => [...ps, created]);
        notify('Product created');
      }
      return true;
    } catch (err) {
      notify(errorMessage(err), 'error');
      return false;
    }
  };

  const move = async (index, dir) => {
    const next = [...products];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    const prev = products;
    setProducts(next.map((p, i) => ({ ...p, sortOrder: i + 1 })));
    try {
      await adminApi.reorderProducts(next.map((p) => p._id));
    } catch (err) {
      setProducts(prev);
      notify(errorMessage(err), 'error');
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

  const filters = [['all', 'All'], ...PRODUCT_STATUSES.map((s) => [s.value, s.label]), ['hidden', 'Hidden']];

  return (
    <div className="adm-stack">
      <div className="adm-filterbar">
        <label className="adm-search">
          <Search size={16} />
          <input type="search" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button type="button" className="adm-btn" onClick={() => setEditing({})}><Plus size={16} /> Add product</button>
      </div>

      <div className="adm-chips" role="group" aria-label="Filter products">
        {filters.map(([key, label]) => (
          <button key={key} type="button" className={filter === key ? 'is-active' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label} <span>{counts[key] || 0}</span>
          </button>
        ))}
      </div>

      <Card className="is-flush">
        {loading ? <div className="adm-pad"><Skeleton rows={5} /></div> : list.length === 0 ? (
          <EmptyState
            title={products.length ? 'No products match' : 'No products yet'}
            text={products.length ? 'Try a different search or filter.' : 'Add your first product to show it on the store.'}
            action={!products.length && <button type="button" className="adm-btn" onClick={() => setEditing({})}><Plus size={16} /> Add product</button>}
          />
        ) : (
          <ul className="adm-plist">
            {list.map((p) => {
              const st = statusOf(p);
              const idx = products.indexOf(p);
              const variants = p.variants?.length ? p.variants : [{ weight: '', price: p.price }];
              return (
                <li key={p._id} className={`adm-prow ${p.visible === false ? 'is-hidden' : ''}`}>
                  {canReorder && (
                    <div className="adm-prow-order">
                      <button type="button" className="adm-icon-btn is-xs" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label={`Move ${p.name} up`}><ArrowUp size={14} /></button>
                      <button type="button" className="adm-icon-btn is-xs" onClick={() => move(idx, 1)} disabled={idx === products.length - 1} aria-label={`Move ${p.name} down`}><ArrowDown size={14} /></button>
                    </div>
                  )}
                  <button type="button" className="adm-prow-thumb" style={{ background: p.tint || '#f1efe7' }} onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>
                    {p.imageUrl ? <img src={imgSrc(p.imageUrl)} alt="" loading="lazy" /> : <span>No image</span>}
                  </button>
                  <div className="adm-prow-main">
                    <button type="button" className="adm-prow-name" onClick={() => setEditing(p)}>{p.name}</button>
                    <span className="adm-prow-meta">
                      {p.flavour}
                      {p.visible === false && <span className="adm-tag is-muted"><EyeOff size={11} /> Hidden</span>}
                    </span>
                    <span className="adm-prow-prices">
                      {variants.map((v) => <span key={v.weight}>{v.weight && <b>{v.weight}</b>} {inr(v.price)}</span>)}
                    </span>
                  </div>
                  <div className="adm-prow-controls">
                    <select
                      className={`adm-status-select is-${productStatus(st).tone}`}
                      value={st}
                      aria-label={`Availability of ${p.name}`}
                      onChange={(e) => patch(p, { status: e.target.value }, `${p.name}: ${productStatus(e.target.value).label}`)}
                    >
                      {PRODUCT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    <label className="adm-switch-row is-small" title="Show on the store">
                      <input type="checkbox" className="adm-switch" checked={p.visible !== false} onChange={(e) => patch(p, { visible: e.target.checked }, e.target.checked ? `${p.name} is visible` : `${p.name} is hidden`)} aria-label={`Show ${p.name} on the store`} />
                      <span>Visible</span>
                    </label>
                    <div className="adm-actions">
                      {p.slug && <a className="adm-icon-btn" href={`/product/${p.slug}`} target="_blank" rel="noreferrer" aria-label={`Open ${p.name} on the store`}><ExternalLink size={15} /></a>}
                      <button type="button" className="adm-icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil size={15} /></button>
                      <button type="button" className="adm-icon-btn is-danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}><Trash2 size={15} /></button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <ProductEditor open={editing !== null} product={editing?._id ? editing : null} onClose={() => setEditing(null)} onSave={save} notify={notify} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete product?"
        message={deleting ? `“${deleting.name}” will be removed from the store and the database. To keep it but stop showing it, switch off “Visible” instead.` : ''}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </div>
  );
}
