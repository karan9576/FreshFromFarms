'use client';

import React, { useState } from 'react';
import axios from 'axios';
import { ArrowRight } from 'lucide-react';
import { getApiUrl } from '../../src/utils/api';

const FIELDS = [
  { id: 'name', label: 'Full name', required: true, minLength: 2, maxLength: 100, autoComplete: 'name' },
  { id: 'phone', label: 'Phone', type: 'tel', required: true, minLength: 10, maxLength: 16, autoComplete: 'tel' },
  { id: 'email', label: 'Email', type: 'email', required: true, maxLength: 254, autoComplete: 'email' },
  { id: 'city', label: 'Delivery city', required: true, maxLength: 80 },
  { id: 'quantity', label: 'How much do you need?', required: true, maxLength: 80, placeholder: 'e.g. 20 kg, or 100 packs of 200g' },
  { id: 'date', label: 'Needed by (optional)', type: 'date' },
];
const USES = ['Shop or resale', 'Office', 'Wedding or event', 'Festival or personal gifts', 'Restaurant or cooking', 'Something else'];

// Sent as a normal contact message, so it reaches the shop's inbox with the customer's address to reply to.
export default function BulkForm() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    setBusy(true);
    setResult(null);
    try {
      await axios.post(`${getApiUrl()}/auth/contact`, {
        name: f.name,
        email: f.email,
        phone: f.phone,
        message: ['BULK / GIFTING ENQUIRY', `For: ${f.use}`, `Quantity: ${f.quantity}`, `City: ${f.city}`, f.date && `Needed by: ${f.date}`, f.notes && `Notes: ${f.notes}`].filter(Boolean).join('\n'),
      });
      form.reset();
      setResult({ ok: true, text: 'Thank you! We have your enquiry and will reply with a price.' });
    } catch (err) {
      setResult({ text: err.response?.data?.message || 'Your enquiry could not be sent. Please WhatsApp us instead.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="bulk-grid">
        {FIELDS.map(({ id, label, ...input }) => (
          <div key={id} className="ff-field">
            <label htmlFor={`bulk-${id}`}>{label}</label>
            <input id={`bulk-${id}`} name={id} type="text" {...input} />
          </div>
        ))}
      </div>
      <div className="ff-field">
        <label htmlFor="bulk-use">What is it for?</label>
        <select id="bulk-use" name="use">{USES.map((u) => <option key={u}>{u}</option>)}</select>
      </div>
      <div className="ff-field">
        <label htmlFor="bulk-notes">Anything else (optional)</label>
        <textarea id="bulk-notes" name="notes" rows="3" maxLength={1000} />
      </div>
      <button type="submit" className="ff-btn ff-btn-primary ff-btn-block" disabled={busy}>{busy ? 'Sending…' : <>Ask for a price <ArrowRight size={18} /></>}</button>
      {result && <p className={result.ok ? 'rv-done' : 'rv-error'} role={result.ok ? 'status' : 'alert'}>{result.text}</p>}
    </form>
  );
}
