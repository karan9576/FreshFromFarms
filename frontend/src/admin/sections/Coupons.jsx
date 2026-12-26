'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Megaphone, Copy } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '../ui/Bits';
import { ConfirmDialog } from '../ui/Overlay';
import { useToast } from '../ui/Toast';
import { adminApi, errorMessage } from '../lib/api';
import { inr, num, date } from '../lib/format';
import CouponEditor from './CouponEditor';

const STATES = {
  live: { label: 'Live', tone: 'good' },
  off: { label: 'Off', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'critical' },
  used_up: { label: 'Used up', tone: 'critical' },
};

// The code customers were already promised by email and on the site
const STARTER = { code: 'FRESHSTART10', type: 'percent', value: 10, firstOrderOnly: true, showOnSite: true };

export default function Coupons() {
  const { notify } = useToast();
  const [coupons, setCoupons] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null closed · coupon without _id = new
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.coupons().then(setCoupons).catch((err) => setError(errorMessage(err)));
  }, []);

  const replace = (c) => setCoupons((list) => list.map((x) => (x._id === c._id ? c : x)));

  const toggle = async (c, key, value, message) => {
    try {
      replace(await adminApi.updateCoupon(c._id, { [key]: value }));
      notify(message);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const save = async (body) => {
    try {
      if (editing?._id) {
        replace(await adminApi.updateCoupon(editing._id, body));
        notify('Coupon saved');
      } else {
        const created = await adminApi.createCoupon(body);
        setCoupons((list) => [created, ...(list || [])]);
        notify(`${created.code} created`);
      }
      return true;
    } catch (err) {
      notify(errorMessage(err), 'error');
      return false;
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteCoupon(deleting._id);
      setCoupons((list) => list.filter((x) => x._id !== deleting._id));
      notify(`${deleting.code} deleted`);
      setDeleting(null);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const copy = async (code) => {
    try { await navigator.clipboard.writeText(code); notify(`${code} copied`); } catch { notify('Could not copy to clipboard', 'error'); }
  };

  const rules = (c) => [
    c.firstOrderOnly ? 'First order only' : c.oncePerCustomer ? 'Once per customer' : '',
    c.expiresAt ? `Last day ${date(c.expiresAt)}` : 'No end date',
    `Used ${num(c.used)}${c.usageLimit ? ` of ${num(c.usageLimit)}` : ''}`,
    c.discountGiven ? `${inr(c.discountGiven)} given` : '',
  ].filter(Boolean);

  return (
    <div className="adm-stack">
      <div className="adm-filterbar">
        <p className="adm-hint">Customers type the code in their cart. The discount is worked out on the server.</p>
        <button type="button" className="adm-btn" onClick={() => setEditing({})}><Plus size={16} /> Add coupon</button>
      </div>

      <Card className="is-flush">
        {error ? <EmptyState title="Couldn't load coupons" text={error} /> : !coupons ? <div className="adm-pad"><Skeleton rows={4} /></div> : coupons.length === 0 ? (
          <EmptyState
            title="No coupons yet"
            text="Start with FRESHSTART10 (10% off the first order), or add your own."
            action={<button type="button" className="adm-btn" onClick={() => setEditing(STARTER)}><Plus size={16} /> Set up FRESHSTART10</button>}
          />
        ) : (
          <ul className="adm-plist">
            {coupons.map((c) => {
              const state = STATES[c.state] || STATES.off;
              return (
                <li key={c._id} className="adm-prow adm-coupon">
                  <div className="adm-prow-main">
                    <button type="button" className="adm-prow-name adm-coupon-code" onClick={() => setEditing(c)}>{c.code}</button>
                    <span className="adm-prow-meta">
                      <span className={`adm-badge is-${state.tone}`}>{state.label}</span>
                      {c.showOnSite && c.state === 'live' && <span className="adm-tag"><Megaphone size={11} /> Shown on website</span>}
                      <span>{c.label}</span>
                    </span>
                    <span className="adm-prow-prices">{rules(c).map((r) => <span key={r}>{r}</span>)}</span>
                  </div>
                  <div className="adm-prow-controls">
                    <label className="adm-switch-row is-small">
                      <input type="checkbox" className="adm-switch" checked={c.active} onChange={(e) => toggle(c, 'active', e.target.checked, `${c.code} is ${e.target.checked ? 'on' : 'off'}`)} aria-label={`${c.code} can be used`} />
                      <span>On</span>
                    </label>
                    <div className="adm-actions">
                      <button type="button" className="adm-icon-btn" onClick={() => copy(c.code)} aria-label={`Copy ${c.code}`}><Copy size={15} /></button>
                      <button type="button" className="adm-icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.code}`}><Pencil size={15} /></button>
                      <button type="button" className="adm-icon-btn is-danger" onClick={() => setDeleting(c)} aria-label={`Delete ${c.code}`}><Trash2 size={15} /></button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <CouponEditor open={editing !== null} coupon={editing} onClose={() => setEditing(null)} onSave={save} notify={notify} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete coupon?"
        message={deleting ? `${deleting.code} will stop working straight away. Past orders keep their discount. To pause it instead, switch it off.` : ''}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </div>
  );
}
