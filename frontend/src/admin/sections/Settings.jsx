'use client';

import React, { useEffect, useState } from 'react';
import { Card, EmptyState, Skeleton } from '../ui/Bits';
import { useToast } from '../ui/Toast';
import { adminApi, errorMessage } from '../lib/api';
import { inr } from '../lib/format';

const MAX = 100; // same limit as backend/services/settings.js

// The cheapest way to reach the minimum with packs on sale now
const cheapestPack = (products) => {
  const packs = products
    .filter((p) => p.status === 'available' && p.visible !== false)
    .flatMap((p) => (p.variants || []).map((v) => ({ weight: v.weight, price: v.price })));
  return packs.sort((a, b) => a.price - b.price)[0];
};

export default function Settings({ products }) {
  const { notify } = useToast();
  const [saved, setSaved] = useState(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.settings()
      .then((s) => { setSaved(s.minOrderPacks); setValue(String(s.minOrderPacks)); })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <Card><EmptyState title="Couldn't load settings" text={error} /></Card>;
  if (saved === null) return <Card><Skeleton rows={3} /></Card>;

  const packs = /^\d+$/.test(value) ? Number(value) : 0;
  const valid = packs >= 1 && packs <= MAX;
  const pack = cheapestPack(products);

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      const { minOrderPacks } = await adminApi.updateSettings({ minOrderPacks: packs });
      setSaved(minOrderPacks);
      setValue(String(minOrderPacks));
      notify(minOrderPacks > 1 ? `Minimum order is now ${minOrderPacks} packs` : 'Minimum order is off');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-stack">
      <Card title="Minimum order">
        <form className="adm-form adm-settings" onSubmit={submit} noValidate>
          <label className="adm-field">
            <span>Packs per order</span>
            <input type="text" inputMode="numeric" maxLength={3} value={value} onChange={(e) => setValue(e.target.value.trim())} aria-invalid={!valid} aria-describedby="adm-min-help" autoComplete="off" />
            {!valid && <em role="alert">Enter a whole number from 1 to {MAX}.</em>}
          </label>
          <p className="adm-hint" id="adm-min-help">
            {!valid ? 'Customers can mix sizes. Enter 1 for no minimum.' : packs === 1
              ? 'No minimum: customers can order a single pack.'
              : `Customers need at least ${packs} packs, in any mix of sizes.${pack ? ` At today's prices the smallest order is ${inr(packs * pack.price)} (${packs} × ${pack.weight}).` : ''} Enter 1 for no minimum.`}
          </p>
          <p className="adm-hint">Checkout follows a change straight away. Website pages can take a minute or two to show it.</p>
          <button type="submit" className="adm-btn" disabled={saving || !valid || packs === saved}>{saving ? 'Saving…' : 'Save'}</button>
        </form>
      </Card>
    </div>
  );
}
