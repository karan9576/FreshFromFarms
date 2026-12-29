'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  X, BookOpen, Gift, Store, Package, MessageCircle, Shield, ShoppingBag, LogIn, LogOut, User, Phone, ChevronRight,
} from 'lucide-react';

/** Mobile slide-out menu (≤850px). Desktop keeps the inline nav links. */
export default function MobileDrawer({
  open, onClose, pathname, user, authLoading, cartCount, onCartClick, onLogout, logoutUrl,
}) {
  const closeRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Lock page scroll, close on Escape, move focus into the drawer
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const goContact = (e) => {
    onClose();
    if (pathname === '/') {
      e.preventDefault();
      setTimeout(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  };

  const items = [
    { href: '/', label: 'Shop', hint: 'Makhana flavours & packs', icon: Store, active: pathname === '/' },
    { href: '/my-orders', label: 'Track orders', hint: 'See where your order is', icon: Package, active: pathname === '/my-orders' },
    { href: '/guides', label: 'Makhana guides', hint: 'How it is made, roasted and sized', icon: BookOpen, active: pathname?.startsWith('/guides') },
    { href: '/bulk', label: 'Bulk orders', hint: 'Shops, offices, weddings, gifts', icon: Gift, active: pathname === '/bulk' },
    { href: '/contact', label: 'Contact us', hint: 'Questions about an order', icon: MessageCircle, active: pathname === '/contact', onClick: goContact },
  ];
  if (user?.isAdmin) {
    items.push({ href: '/admin', label: 'Admin dashboard', hint: 'Orders, products, customers', icon: Shield, active: pathname === '/admin' });
  }

  if (!mounted) return null;
  return createPortal((
    <div className={`ff-drawer-root ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open ? true : undefined}>
      <button type="button" className="ff-drawer-scrim" aria-label="Close menu" tabIndex={-1} onClick={onClose} />
      <aside className="ff-drawer" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="ff-drawer-head">
          <Link href="/" onClick={onClose} className="ff-drawer-logo" aria-label="FreshFromFarms home">
            <img src="/brand/logo-white.webp" alt="FreshFromFarms" width="596" height="471" />
          </Link>
          <button ref={closeRef} type="button" className="ff-drawer-close" onClick={onClose} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        {authLoading ? (
          <div className="ff-drawer-me is-loading" aria-hidden="true" />
        ) : user ? (
          <div className="ff-drawer-me">
            {user.picture
              ? <img className="ff-drawer-avatar" src={user.picture} alt="" referrerPolicy="no-referrer" />
              : <span className="ff-drawer-avatar"><User size={18} /></span>}
            <span className="ff-drawer-me-text">
              <small>Signed in as</small>
              <strong>{user.displayName || user.email}</strong>
            </span>
          </div>
        ) : (
          <Link href="/login" onClick={onClose} className="ff-drawer-login">
            <span className="ff-drawer-login-icon"><LogIn size={18} /></span>
            <span className="ff-drawer-me-text">
              <strong>Log in or sign up</strong>
              <small>Track orders and check out faster</small>
            </span>
            <ChevronRight size={18} />
          </Link>
        )}

        <p className="ff-drawer-label">Menu</p>
        <nav className="ff-drawer-nav">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <Link
                key={it.href}
                href={it.href}
                prefetch={it.href === '/guides' || it.href === '/bulk' ? false : undefined}
                className={it.active ? 'is-active' : ''}
                aria-current={it.active ? 'page' : undefined}
                onClick={it.onClick || onClose}
              >
                <span className="ff-drawer-icon"><Icon size={18} /></span>
                <span className="ff-drawer-text">
                  <span>{it.label}</span>
                  <small>{it.hint}</small>
                </span>
                <ChevronRight size={16} className="ff-drawer-chev" />
              </Link>
            );
          })}
        </nav>

        <button type="button" className="ff-drawer-cart" onClick={() => { onClose(); onCartClick(); }}>
          <ShoppingBag size={18} />
          <span>Your cart</span>
          <em>{cartCount > 0 ? `${cartCount} item${cartCount > 1 ? 's' : ''}` : 'Empty'}</em>
        </button>

        <div className="ff-drawer-foot">
          <a href="tel:+919870415174" className="ff-drawer-help">
            <Phone size={15} />
            <span>Need help? <strong>+91 98704 15174</strong></span>
          </a>
          {user && (
            <a href={logoutUrl} className="ff-drawer-logout" onClick={onLogout}>
              <LogOut size={16} /> Log out
            </a>
          )}
        </div>
      </aside>
    </div>
  ), document.body);
}
