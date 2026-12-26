'use client';

import React, { useState } from 'react';
import { Copy, Mail, Phone, MapPin, CreditCard, TriangleAlert } from 'lucide-react';
import { Drawer } from '../ui/Overlay';
import { StatusBadge } from '../ui/Bits';
import { ORDER_STATUSES } from '../lib/status';
import { inr, dateTime, shortId, isCod } from '../lib/format';
import { useToast } from '../ui/Toast';

export default function OrderDrawer({ order, onClose, onStatusChange }) {
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);
  if (!order) return null;

  const address = [order.addressLine1, order.addressLine2, `${order.city}, ${order.state} - ${order.pincode}`].filter(Boolean).join('\n');

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${what} copied`);
    } catch {
      notify('Could not copy to clipboard', 'error');
    }
  };

  const change = async (status) => {
    setSaving(true);
    await onStatusChange(order, status);
    setSaving(false);
  };

  return (
    <Drawer
      open={!!order}
      onClose={onClose}
      title={`Order ${shortId(order._id)}`}
      subtitle={dateTime(order.createdAt)}
    >
      <div className="adm-drawer-section">
        <div className="adm-row-between">
          <StatusBadge status={order.status} />
          <label className="adm-inline-field">
            <span>Update status</span>
            <select value={order.status} onChange={(e) => change(e.target.value)} disabled={saving}>
              {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.value}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="adm-drawer-section">
        <h4>Items</h4>
        <table className="adm-table is-compact">
          <thead><tr><th>Product</th><th>Size</th><th className="is-num">Qty</th><th className="is-num">Amount</th></tr></thead>
          <tbody>
            {(order.items || []).map((i, idx) => (
              <tr key={`${i.name}-${idx}`}>
                <td>{i.name}</td><td>{i.weight}</td><td className="is-num">{i.quantity}</td><td className="is-num">{inr(i.price * i.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {order.discount > 0 && <tr className="is-sub"><td colSpan={3}>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</td><td className="is-num">-{inr(order.discount)}</td></tr>}
            {order.deliveryCharge > 0 && <tr className="is-sub"><td colSpan={3}>Delivery</td><td className="is-num">{inr(order.deliveryCharge)}</td></tr>}
            <tr><td colSpan={3}>Total</td><td className="is-num">{inr(order.totalAmount)}</td></tr>
          </tfoot>
        </table>
        {order.couponNote && <p className="adm-coupon-note"><TriangleAlert size={15} /> {order.couponNote} Check before you pack it.</p>}
      </div>

      <div className="adm-drawer-section">
        <h4>Customer</h4>
        <ul className="adm-facts">
          <li><Mail size={15} /><a href={`mailto:${order.email}`}>{order.email}</a></li>
          <li><Phone size={15} /><a href={`tel:${order.phone}`}>{order.phone}</a></li>
          <li>
            <MapPin size={15} />
            <span className="adm-pre">{address}</span>
            <button type="button" className="adm-icon-btn" onClick={() => copy(address, 'Address')} aria-label="Copy address"><Copy size={14} /></button>
          </li>
        </ul>
      </div>

      <div className="adm-drawer-section">
        <h4>Payment</h4>
        <ul className="adm-facts">
          <li><CreditCard size={15} /><span>{isCod(order) ? 'Cash on delivery' : 'Online (Razorpay)'}</span></li>
          {!isCod(order) && (
            <>
              <li className="adm-mono"><span>Order</span>{order.razorpayOrderId}</li>
              <li className="adm-mono"><span>Payment</span>{order.razorpayPaymentId}</li>
            </>
          )}
          <li className="adm-mono"><span>Full ID</span>{order._id}
            <button type="button" className="adm-icon-btn" onClick={() => copy(order._id, 'Order ID')} aria-label="Copy order ID"><Copy size={14} /></button>
          </li>
        </ul>
      </div>
    </Drawer>
  );
}
