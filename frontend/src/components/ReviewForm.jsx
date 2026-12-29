'use client';

import React, { useState } from 'react';
import axios from 'axios';
import { Star } from 'lucide-react';
import { getApiUrl } from '../utils/api';

const WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

// Shown under a delivered order, once per product. `email` is only needed for guest orders.
export default function ReviewForm({ orderId, item, email, defaultName = '' }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  // Until the customer types, show their account name, which can arrive after this form does.
  const [typedName, setName] = useState(null);
  const name = typedName ?? defaultName;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const id = `review-${orderId}-${item.replace(/\W+/g, '-')}`;

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) { setError('Please choose 1 to 5 stars.'); return; }
    setBusy(true);
    setError('');
    try {
      const res = await axios.post(`${getApiUrl()}/reviews`, { orderId, item, rating, text, name, ...(email ? { email } : {}) }, { withCredentials: true });
      setDone(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Your review could not be sent. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (done) return <p className="rv-done" role="status">{done}</p>;

  return (
    <details className="rv-form">
      <summary><Star size={16} /> Review {item}</summary>
      <form onSubmit={submit}>
        <fieldset className="rv-pick">
          <legend>Your rating</legend>
          {WORDS.map((word, i) => (
            <label key={word} className={i < rating ? 'is-on' : ''}>
              <input type="radio" name={id} value={i + 1} checked={rating === i + 1} onChange={() => { setRating(i + 1); setError(''); }} aria-label={`${i + 1} out of 5, ${word}`} />
              <Star size={28} aria-hidden="true" />
            </label>
          ))}
          <span>{WORDS[rating - 1] || ''}</span>
        </fieldset>
        <div className="ff-field">
          <label htmlFor={`${id}-text`}>Your review</label>
          <textarea id={`${id}-text`} rows="3" minLength={10} maxLength={1000} required value={text} onChange={(e) => setText(e.target.value)} placeholder="Taste, freshness, size, packing: good or bad" />
        </div>
        <div className="ff-field">
          <label htmlFor={`${id}-name`}>Name shown with your review</label>
          <input id={`${id}-name`} type="text" minLength={2} maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {error && <p className="rv-error" role="alert">{error}</p>}
        <button type="submit" className="ff-btn ff-btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send review'}</button>
        <p className="rv-note">We check reviews before they appear on the product page. Your email and order are never shown.</p>
      </form>
    </details>
  );
}
