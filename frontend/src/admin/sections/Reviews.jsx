'use client';

import React, { useState } from 'react';
import { Check, EyeOff, Star, Trash2 } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '../ui/Bits';
import { ConfirmDialog } from '../ui/Overlay';
import { useToast } from '../ui/Toast';
import { adminApi, errorMessage } from '../lib/api';
import { date, shortId } from '../lib/format';

const STATES = {
  pending: { label: 'Waiting for you', tone: 'warning' },
  approved: { label: 'On website', tone: 'good' },
  hidden: { label: 'Hidden', tone: 'neutral' },
};

export default function Reviews({ reviews, setReviews, error }) {
  const { notify } = useToast();
  const [filter, setFilter] = useState('all');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const setStatus = async (r, status) => {
    try {
      const saved = await adminApi.updateReview(r._id, status);
      setReviews((list) => list.map((x) => (x._id === r._id ? saved : x)));
      notify(status === 'approved' ? 'Review is on the website within a minute' : 'Review hidden');
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteReview(deleting._id);
      setReviews((list) => list.filter((x) => x._id !== deleting._id));
      notify('Review deleted');
      setDeleting(null);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const rows = (reviews || []).filter((r) => filter === 'all' || r.status === filter);

  return (
    <div className="adm-stack">
      <p className="adm-hint">Customers can write a review once their order is marked Delivered. Approve honest reviews, good or bad. Hide only abuse, spam or private details: hiding low ratings misleads shoppers.</p>
      <div className="adm-chips">
        {[['all', 'All'], ...Object.entries(STATES).map(([k, s]) => [k, s.label])].map(([k, label]) => (
          <button key={k} type="button" className={filter === k ? 'is-active' : ''} aria-pressed={filter === k} onClick={() => setFilter(k)}>
            {label} <span>{(reviews || []).filter((r) => k === 'all' || r.status === k).length}</span>
          </button>
        ))}
      </div>
      <Card className="is-flush">
        {error ? <EmptyState title="Couldn't load reviews" text={error} /> : !reviews ? <div className="adm-pad"><Skeleton rows={4} /></div> : rows.length === 0 ? (
          <EmptyState title="No reviews here" text="New reviews wait here for your approval." />
        ) : (
          <ul className="adm-plist">
            {rows.map((r) => {
              const state = STATES[r.status] || STATES.pending;
              return (
                <li key={r._id} className="adm-prow adm-coupon">
                  <div className="adm-prow-main">
                    <strong className="adm-review-stars" aria-label={`${r.rating} out of 5 stars`}>{r.rating} <Star size={14} aria-hidden="true" /> {r.productName}</strong>
                    <p className="adm-review-text">{r.text}</p>
                    <span className="adm-prow-meta">
                      <span className={`adm-badge is-${state.tone}`}>{state.label}</span>
                      <span>{r.name} · {date(r.createdAt)} · Order {shortId(r.order)}</span>
                    </span>
                  </div>
                  <div className="adm-prow-controls">
                    {r.status !== 'approved' && <button type="button" className="adm-btn" onClick={() => setStatus(r, 'approved')}><Check size={15} /> Approve</button>}
                    {r.status !== 'hidden' && <button type="button" className="adm-btn is-ghost" onClick={() => setStatus(r, 'hidden')}><EyeOff size={15} /> Hide</button>}
                    <button type="button" className="adm-icon-btn is-danger" onClick={() => setDeleting(r)} aria-label={`Delete review by ${r.name}`}><Trash2 size={15} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <ConfirmDialog
        open={!!deleting}
        title="Delete review?"
        message={deleting ? `The review by ${deleting.name} will be deleted for good, and the customer can write a new one. To only take it off the website, choose Hide.` : ''}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </div>
  );
}
