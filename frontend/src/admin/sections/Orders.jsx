'use client';

import React, { useMemo, useState } from 'react';
import { Search, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, StatusBadge, EmptyState, Skeleton } from '../ui/Bits';
import { ORDER_STATUSES, OPEN_STATUSES } from '../lib/status';
import { inr, dateTime, shortId, isCod, date } from '../lib/format';
import { downloadCsv } from '../lib/csv';

const PAGE = 15;

export default function Orders({ orders, loading, onOpenOrder, onStatusChange }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('open');
  const [page, setPage] = useState(0);

  const counts = useMemo(() => {
    const c = { all: orders.length, open: 0 };
    orders.forEach((o) => {
      c[o.status] = (c[o.status] || 0) + 1;
      if (OPEN_STATUSES.includes(o.status)) c.open += 1;
    });
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'open' && !OPEN_STATUSES.includes(o.status)) return false;
      if (filter !== 'open' && filter !== 'all' && o.status !== filter) return false;
      if (!q) return true;
      return [o._id, o.email, o.phone, o.city, o.pincode, ...(o.items || []).map((i) => i.name)]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [orders, query, filter]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE, current * PAGE + PAGE);

  const filters = [
    ['open', 'Needs action'],
    ['all', 'All'],
    ...ORDER_STATUSES.filter((s) => counts[s.value]).map((s) => [s.value, s.value]),
  ];

  const exportCsv = () => downloadCsv(
    `orders-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      { label: 'Order ID', value: (o) => o._id },
      { label: 'Date', value: (o) => date(o.createdAt) },
      { label: 'Status', value: (o) => o.status },
      { label: 'Email', value: (o) => o.email },
      { label: 'Phone', value: (o) => o.phone },
      { label: 'Address', value: (o) => [o.addressLine1, o.addressLine2].filter(Boolean).join(', ') },
      { label: 'City', value: (o) => o.city },
      { label: 'State', value: (o) => o.state },
      { label: 'Pincode', value: (o) => o.pincode },
      { label: 'Items', value: (o) => (o.items || []).map((i) => `${i.name} ${i.weight} x${i.quantity}`).join('; ') },
      { label: 'Coupon', value: (o) => o.couponCode || '' },
      { label: 'Discount (INR)', value: (o) => o.discount || 0 },
      { label: 'Delivery (INR)', value: (o) => o.deliveryCharge || 0 },
      { label: 'Total (INR)', value: (o) => o.totalAmount },
      { label: 'Payment', value: (o) => (isCod(o) ? 'COD' : 'Online') },
    ],
    filtered,
  );

  return (
    <div className="adm-stack">
      <div className="adm-filterbar">
        <label className="adm-search">
          <Search size={16} />
          <input
            type="search"
            placeholder="Search order ID, email, phone, city, product"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(0); }}
          />
        </label>
        <button type="button" className="adm-btn is-ghost" onClick={exportCsv} disabled={!filtered.length}>
          <Download size={16} /> Export CSV
        </button>
      </div>

      <div className="adm-chips" role="group" aria-label="Filter by status">
        {filters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={filter === key ? 'is-active' : ''}
            aria-pressed={filter === key}
            onClick={() => { setFilter(key); setPage(0); }}
          >
            {label} <span>{counts[key] || 0}</span>
          </button>
        ))}
      </div>

      <Card>
        {loading ? <Skeleton rows={6} /> : filtered.length === 0 ? (
          <EmptyState
            title={orders.length ? 'No orders match' : 'No orders yet'}
            text={orders.length ? 'Try another search or status filter.' : 'Orders appear here as soon as customers check out.'}
          />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table is-rows">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th className="is-num">Total</th>
                    <th>Payment</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((o) => {
                    const qty = (o.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
                    return (
                      <tr key={o._id} onClick={() => onOpenOrder(o)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpenOrder(o)}>
                        <td data-label="Order"><strong>{shortId(o._id)}</strong><small>{dateTime(o.createdAt)}</small></td>
                        <td data-label="Customer"><span className="adm-ellipsis">{o.email}</span><small>{o.city}{o.state ? `, ${o.state}` : ''}</small></td>
                        <td data-label="Items"><span className="adm-ellipsis">{o.items?.[0]?.name || '—'}</span><small>{qty} item{qty === 1 ? '' : 's'}</small></td>
                        <td data-label="Total" className="is-num"><strong>{inr(o.totalAmount)}</strong></td>
                        <td data-label="Payment">{isCod(o) ? 'COD' : 'Online'}</td>
                        <td data-label="Status" onClick={(e) => e.stopPropagation()}>
                          <div className="adm-status-cell">
                            <StatusBadge status={o.status} />
                            <select
                              aria-label={`Change status of order ${shortId(o._id)}`}
                              value={o.status}
                              onChange={(e) => onStatusChange(o, e.target.value)}
                            >
                              {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.value}</option>)}
                            </select>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="adm-pager">
              <span>{current * PAGE + 1}–{Math.min(filtered.length, (current + 1) * PAGE)} of {filtered.length}</span>
              <div>
                <button type="button" className="adm-icon-btn" onClick={() => setPage(current - 1)} disabled={current === 0} aria-label="Previous page"><ChevronLeft size={16} /></button>
                <button type="button" className="adm-icon-btn" onClick={() => setPage(current + 1)} disabled={current >= pages - 1} aria-label="Next page"><ChevronRight size={16} /></button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
