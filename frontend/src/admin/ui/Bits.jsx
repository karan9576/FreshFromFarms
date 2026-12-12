'use client';

import React from 'react';
import { Inbox } from 'lucide-react';
import { statusMeta } from '../lib/status';

export function StatusBadge({ status }) {
  const meta = statusMeta(status);
  const Icon = meta.icon;
  return (
    <span className={`adm-badge is-${meta.tone}`}>
      <Icon size={13} aria-hidden="true" />
      {meta.value}
    </span>
  );
}

// Stat tile: label · value · optional note
export function StatTile({ label, value, note, icon: Icon }) {
  return (
    <div className="adm-tile">
      <div className="adm-tile-top">
        <span className="adm-tile-label">{label}</span>
        {Icon && <span className="adm-tile-icon"><Icon size={16} /></span>}
      </div>
      <strong className="adm-tile-value">{value}</strong>
      {note && <span className="adm-tile-note">{note}</span>}
    </div>
  );
}

export function Card({ title, actions, children, className = '' }) {
  return (
    <section className={`adm-card ${className}`}>
      {(title || actions) && (
        <header className="adm-card-head">
          {title && <h3>{title}</h3>}
          {actions && <div className="adm-card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="adm-empty">
      <span className="adm-empty-icon"><Inbox size={22} /></span>
      <h4>{title}</h4>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ rows = 4 }) {
  return (
    <div className="adm-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <span key={i} />)}
    </div>
  );
}

export function Avatar({ name = '', src }) {
  const initials = name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
  if (src) {
    return <img className="adm-avatar" src={src} alt="" referrerPolicy="no-referrer" />;
  }
  return <span className="adm-avatar">{initials}</span>;
}
