'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Shared behaviour for modal and drawer: Escape closes, focus moves inside, body scroll locks.
function useOverlay(open, onClose, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      const el = ref.current?.querySelector('input, select, textarea, button:not(.adm-x)');
      (el || ref.current)?.focus();
    }, 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
    };
  }, [open, onClose, ref]);
}

export function Modal({ open, title, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);
  useOverlay(open, onClose, ref);
  if (!open) return null;
  return (
    <div className="adm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`adm-modal is-${size}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header className="adm-modal-head">
          <h2>{title}</h2>
          <button type="button" className="adm-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="adm-modal-body">{children}</div>
        {footer && <footer className="adm-modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Drawer({ open, title, subtitle, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);
  useOverlay(open, onClose, ref);
  if (!open) return null;
  return (
    <div className="adm-overlay is-drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside ref={ref} className={`adm-drawer is-${size}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header className="adm-drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="adm-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="adm-drawer-body">{children}</div>
        {footer && <footer className="adm-drawer-foot">{footer}</footer>}
      </aside>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', onConfirm, onClose, busy }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      size="sm"
      footer={(
        <>
          <button type="button" className="adm-btn is-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="adm-btn is-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        </>
      )}
    >
      <p className="adm-muted">{message}</p>
    </Modal>
  );
}
