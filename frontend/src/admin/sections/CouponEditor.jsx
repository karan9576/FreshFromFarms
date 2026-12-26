'use client';

import React, { useEffect, useState } from 'react';
import { Drawer } from '../ui/Overlay';

const EMPTY = {
  code: '', type: 'percent', value: '', minOrder: '', maxDiscount: '', expiresAt: '', usageLimit: '',
  firstOrderOnly: false, oncePerCustomer: false, active: true, showOnSite: false,
};

// Dates are stored as the end of the day in India
const indiaDay = (d) => (d ? new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '');

const toForm = (c) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.keys(EMPTY).filter((k) => c?.[k] !== undefined && c[k] !== null).map((k) => [k, c[k]])),
  minOrder: c?.minOrder || '',
  expiresAt: indiaDay(c?.expiresAt),
});

const whole = (v) => Number.isInteger(Number(v)) && Number(v) >= 1;

function validate(f) {
  const e = {};
  if (!/^[A-Z0-9]{3,20}$/.test(f.code)) e.code = '3 to 20 letters and numbers, no spaces';
  if (!whole(f.value) || (f.type === 'percent' && Number(f.value) > 90)) e.value = f.type === 'percent' ? 'Whole number, 1 to 90' : 'Whole rupees';
  for (const k of ['minOrder', 'usageLimit', ...(f.type === 'percent' ? ['maxDiscount'] : [])]) {
    if (f[k] !== '' && !whole(f[k])) e[k] = 'Whole number, or leave empty';
  }
  return e;
}

export default function CouponEditor({ open, coupon, onClose, onSave, notify }) {
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isNew = !coupon?._id;

  useEffect(() => {
    if (open) { setF(toForm(coupon)); setErrors({}); }
  }, [open, coupon]);

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const field = (k) => ({ value: f[k], onChange: (e) => set(k, e.target.value), 'aria-invalid': !!errors[k] });
  const number = (k) => ({ type: 'number', min: '1', step: '1', inputMode: 'numeric', ...field(k) });
  const toggle = (k, label, hint) => (
    <label className="adm-switch-row">
      <input type="checkbox" className="adm-switch" checked={f[k]} onChange={(e) => set(k, e.target.checked)} />
      <span>{label}{hint && <small className="adm-switch-hint">{hint}</small>}</span>
    </label>
  );

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) { notify?.('Please fix the highlighted fields', 'error'); return; }
    setSaving(true);
    const ok = await onSave({ ...f, value: Number(f.value), minOrder: Number(f.minOrder) || 0 });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isNew ? 'New coupon' : `Edit ${coupon.code}`}
      subtitle="Changes apply to new orders straight away."
      footer={(
        <>
          <button type="button" className="adm-btn is-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="adm-coupon-form" className="adm-btn" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create coupon' : 'Save changes'}</button>
        </>
      )}
    >
      <form id="adm-coupon-form" className="adm-form" onSubmit={submit} noValidate>
        <fieldset className="adm-fieldset">
          <legend>Discount</legend>
          <label className="adm-field">
            <span>Code</span>
            <input value={f.code} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="DIWALI20" maxLength={20} aria-invalid={!!errors.code} autoComplete="off" />
            {errors.code && <em>{errors.code}</em>}
          </label>
          <div className="adm-field-row">
            <label className="adm-field">
              <span>Type</span>
              <select {...field('type')}><option value="percent">Percentage (%)</option><option value="flat">Fixed amount (₹)</option></select>
            </label>
            <label className="adm-field">
              <span>{f.type === 'percent' ? 'Percent off' : 'Rupees off'}</span>
              <input {...number('value')} placeholder={f.type === 'percent' ? '10' : '50'} />
              {errors.value && <em>{errors.value}</em>}
            </label>
          </div>
        </fieldset>

        <fieldset className="adm-fieldset">
          <legend>Limits</legend>
          <p className="adm-hint">Leave any of these empty for no limit.</p>
          <div className="adm-field-row">
            <label className="adm-field">
              <span>Minimum order ₹</span>
              <input {...number('minOrder')} />
              {errors.minOrder && <em>{errors.minOrder}</em>}
            </label>
            {f.type === 'percent' && (
              <label className="adm-field">
                <span>Maximum discount ₹</span>
                <input {...number('maxDiscount')} />
                {errors.maxDiscount && <em>{errors.maxDiscount}</em>}
              </label>
            )}
          </div>
          <div className="adm-field-row">
            <label className="adm-field">
              <span>Last day</span>
              <input type="date" {...field('expiresAt')} />
            </label>
            <label className="adm-field">
              <span>Total uses <small>(all customers)</small></span>
              <input {...number('usageLimit')} />
              {errors.usageLimit && <em>{errors.usageLimit}</em>}
            </label>
          </div>
          {toggle('firstOrderOnly', 'First order only', 'Customers must sign in to use it')}
          {!f.firstOrderOnly && toggle('oncePerCustomer', 'Once per customer', 'Customers must sign in to use it')}
        </fieldset>

        <fieldset className="adm-fieldset">
          <legend>Visibility</legend>
          {toggle('active', 'Customers can use this code')}
          {toggle('showOnSite', 'Show on the website', 'In the top bar, the newsletter email and the chat assistant. If several are on, the newest is shown.')}
        </fieldset>
      </form>
    </Drawer>
  );
}
