'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { IndianRupee, ShoppingBag, TrendingUp, Users, ArrowUpRight } from 'lucide-react';
import { adminApi, errorMessage } from '../lib/api';
import { inr, num, compact, shortDay, shortId, dateTime } from '../lib/format';
import { ORDER_STATUSES } from '../lib/status';
import { Card, StatTile, StatusBadge, EmptyState, Skeleton } from '../ui/Bits';
import ColumnChart from '../ui/ColumnChart';

const RANGES = [7, 30, 90];

function ChartWithTable({ title, series, field, formatValue, formatTick }) {
  const [asTable, setAsTable] = useState(false);
  const data = series.map((d) => ({ key: d.date, label: shortDay(d.date), value: d[field] }));
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <Card
      title={title}
      actions={(
        <button type="button" className="adm-link" onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'Show chart' : 'View as table'}
        </button>
      )}
    >
      <p className="adm-card-kpi">{formatValue(total)} <span>in this period</span></p>
      {asTable ? (
        <div className="adm-table-wrap is-short">
          <table className="adm-table">
            <thead><tr><th>Date</th><th className="is-num">{title}</th></tr></thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.key}><td>{d.label}</td><td className="is-num">{formatValue(d.value)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ColumnChart data={data} formatValue={formatValue} formatTick={formatTick} ariaLabel={`${title} per day`} />
      )}
    </Card>
  );
}

export default function Overview({ orders, onOpenOrder, goTo }) {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      setStats(await adminApi.stats(days));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [days]);

  useEffect(() => { load(); }, [load]);

  // Older backends return only { stats, totalUsers, totalRevenue }
  const legacy = stats && !stats.totals;
  const totals = stats?.totals || {
    revenue: stats?.totalRevenue || 0,
    orders: orders.length,
    openOrders: 0,
    avgOrderValue: 0,
    users: stats?.totalUsers || 0,
    newUsers: 0,
  };
  const series = stats?.series || (stats?.stats || []).map((s) => ({ date: s.date, visits: s.visits || 0, signups: s.signups || 0, revenue: s.revenue || 0, orders: 0 })).reverse();

  const statusCounts = stats?.statusCounts || orders.reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] || 0) + 1 }), {});
  const statusRows = ORDER_STATUSES.map((s) => ({ ...s, count: statusCounts[s.value] || 0 })).filter((s) => s.count > 0);
  const statusMax = Math.max(1, ...statusRows.map((s) => s.count));
  const recent = orders.slice(0, 6);

  return (
    <div className="adm-stack">
      <div className="adm-filterbar">
        <div className="adm-seg" role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <button key={r} type="button" className={days === r ? 'is-active' : ''} aria-pressed={days === r} onClick={() => setDays(r)}>
              {r} days
            </button>
          ))}
        </div>
        {legacy && <span className="adm-hint">Some figures need the latest backend deploy.</span>}
      </div>

      {error && <div className="adm-alert">{error} <button type="button" className="adm-link" onClick={load}>Retry</button></div>}

      {!stats && !error ? <Skeleton rows={3} /> : (
        <>
          <div className="adm-tiles">
            <StatTile label="Revenue" icon={IndianRupee} value={inr(totals.revenue)} note={totals.rangeRevenue !== undefined ? `${inr(totals.rangeRevenue)} in last ${days} days` : 'All time'} />
            <StatTile label="Orders" icon={ShoppingBag} value={num(totals.orders)} note={`${num(totals.openOrders)} need action`} />
            <StatTile label="Average order" icon={TrendingUp} value={inr(totals.avgOrderValue)} note="Excludes cancelled" />
            <StatTile label="Customers" icon={Users} value={num(totals.users)} note={`${num(totals.newUsers)} new in last ${days} days`} />
          </div>

          <div className="adm-grid-2">
            <ChartWithTable title="Revenue" series={series} field="revenue" formatValue={inr} formatTick={(v) => `₹${compact(v)}`} />
            <ChartWithTable title="Store visits" series={series} field="visits" formatValue={num} formatTick={compact} />
          </div>
        </>
      )}

      <div className="adm-grid-2 is-uneven">
        <Card
          title="Recent orders"
          actions={<button type="button" className="adm-link" onClick={() => goTo('orders')}>All orders <ArrowUpRight size={14} /></button>}
        >
          {recent.length === 0 ? (
            <EmptyState title="No orders yet" text="Orders will appear here as soon as customers check out." />
          ) : (
            <ul className="adm-list">
              {recent.map((o) => (
                <li key={o._id}>
                  <button type="button" className="adm-list-row" onClick={() => onOpenOrder(o)}>
                    <span className="adm-list-main">
                      <strong>{shortId(o._id)}</strong>
                      <span>{o.email} · {dateTime(o.createdAt)}</span>
                    </span>
                    <StatusBadge status={o.status} />
                    <span className="adm-list-amt">{inr(o.totalAmount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Orders by status">
          {statusRows.length === 0 ? (
            <EmptyState title="Nothing to show" text="Status counts appear once orders come in." />
          ) : (
            <ul className="adm-hbars">
              {statusRows.map((s) => (
                <li key={s.value}>
                  <StatusBadge status={s.value} />
                  <span className="adm-hbar-track">
                    <span className="adm-hbar" style={{ width: `${(s.count / statusMax) * 100}%` }} title={`${s.value}: ${s.count}`} />
                  </span>
                  <span className="adm-hbar-val">{num(s.count)}</span>
                </li>
              ))}
            </ul>
          )}

          {stats?.topProducts?.length > 0 && (
            <>
              <h4 className="adm-subhead">Top products</h4>
              <table className="adm-table is-compact">
                <thead><tr><th>Product</th><th className="is-num">Qty</th><th className="is-num">Revenue</th></tr></thead>
                <tbody>
                  {stats.topProducts.map((p) => (
                    <tr key={p.name}><td>{p.name}</td><td className="is-num">{num(p.quantity)}</td><td className="is-num">{inr(p.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
