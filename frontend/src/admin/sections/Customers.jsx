'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search, Download, ShieldCheck } from 'lucide-react';
import { Card, EmptyState, Skeleton, Avatar } from '../ui/Bits';
import { adminApi, errorMessage, statusCode } from '../lib/api';
import { inr, num, date } from '../lib/format';
import { downloadCsv } from '../lib/csv';

export default function Customers() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    adminApi.users()
      .then(setUsers)
      .catch((err) => setError(statusCode(err) === 404 ? 'The customer list needs the latest backend deploy.' : errorMessage(err)));
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users || []).filter((u) => !q || `${u.displayName} ${u.email}`.toLowerCase().includes(q));
  }, [users, query]);

  const exportCsv = () => downloadCsv(
    `customers-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      { label: 'Name', value: (u) => u.displayName },
      { label: 'Email', value: (u) => u.email },
      { label: 'Sign-in', value: (u) => u.provider },
      { label: 'Verified', value: (u) => (u.isVerified ? 'Yes' : 'No') },
      { label: 'Orders', value: (u) => u.orders },
      { label: 'Spent (INR)', value: (u) => u.spent },
      { label: 'Joined', value: (u) => date(u.createdAt) },
    ],
    list,
  );

  return (
    <div className="adm-stack">
      <div className="adm-filterbar">
        <label className="adm-search">
          <Search size={16} />
          <input type="search" placeholder="Search name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button type="button" className="adm-btn is-ghost" onClick={exportCsv} disabled={!list.length}><Download size={16} /> Export CSV</button>
      </div>

      <Card>
        {error ? <EmptyState title="Couldn't load customers" text={error} /> : !users ? <Skeleton rows={6} /> : list.length === 0 ? (
          <EmptyState title={users.length ? 'No customers match' : 'No customers yet'} text={users.length ? 'Try a different search.' : 'Customers appear here when they sign up.'} />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table is-rows">
              <thead>
                <tr><th>Customer</th><th>Sign-in</th><th>Verified</th><th className="is-num">Orders</th><th className="is-num">Spent</th><th>Joined</th></tr>
              </thead>
              <tbody>
                {list.map((u) => (
                  <tr key={u._id}>
                    <td data-label="Customer">
                      <div className="adm-person">
                        <Avatar name={u.displayName} src={u.picture} />
                        <span>
                          <strong>{u.displayName} {u.isAdmin && <span className="adm-tag"><ShieldCheck size={12} /> Admin</span>}</strong>
                          <small>{u.email}</small>
                        </span>
                      </div>
                    </td>
                    <td data-label="Sign-in">{u.provider}</td>
                    <td data-label="Verified">{u.isVerified ? 'Yes' : 'No'}</td>
                    <td data-label="Orders" className="is-num">{num(u.orders)}</td>
                    <td data-label="Spent" className="is-num">{inr(u.spent)}</td>
                    <td data-label="Joined">{date(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
