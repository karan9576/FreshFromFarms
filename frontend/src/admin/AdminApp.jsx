'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, ShoppingBag, Package, Users, RefreshCw, ExternalLink, LogOut, Menu, X, Settings2, ShieldAlert, Star, TicketPercent,
} from 'lucide-react';
import './admin.css';
import { ToastProvider, useToast } from './ui/Toast';
import { Avatar } from './ui/Bits';
import { adminApi, errorMessage } from './lib/api';
import { OPEN_STATUSES } from './lib/status';
import Overview from './sections/Overview';
import Orders from './sections/Orders';
import Products from './sections/Products';
import Coupons from './sections/Coupons';
import Reviews from './sections/Reviews';
import Customers from './sections/Customers';
import Settings from './sections/Settings';
import OrderDrawer from './sections/OrderDrawer';

const NAV = [
  { id: 'overview', label: 'Overview', hint: 'Sales at a glance', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', hint: 'Pack & ship', icon: ShoppingBag },
  { id: 'products', label: 'Products', hint: 'Prices, stock, photos', icon: Package },
  { id: 'coupons', label: 'Coupons', hint: 'Discount codes', icon: TicketPercent },
  { id: 'reviews', label: 'Reviews', hint: 'Approve or hide', icon: Star },
  { id: 'customers', label: 'Customers', hint: 'Accounts & spend', icon: Users },
  { id: 'settings', label: 'Settings', hint: 'Minimum order', icon: Settings2 },
];

const readHash = () => {
  if (typeof window === 'undefined') return 'overview';
  const h = window.location.hash.replace('#', '');
  return NAV.some((n) => n.id === h) ? h : 'overview';
};

function Console({ me }) {
  const { notify } = useToast();
  const [section, setSection] = useState('overview');
  const [navOpen, setNavOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState(null);
  const [reviewsError, setReviewsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [openOrder, setOpenOrder] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setSection(readHash());
    const onHash = () => setSection(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goTo = useCallback((id) => {
    window.location.hash = id;
    setSection(id);
    setNavOpen(false);
    document.querySelector('.adm-main')?.scrollTo({ top: 0 });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const [o, p, r] = await Promise.allSettled([adminApi.orders(), adminApi.products(), adminApi.reviews()]);
    if (o.status === 'fulfilled') setOrders(Array.isArray(o.value) ? o.value : []);
    else notify(`Orders: ${errorMessage(o.reason)}`, 'error');
    if (p.status === 'fulfilled') setProducts(Array.isArray(p.value) ? p.value : []);
    else notify(`Products: ${errorMessage(p.reason)}`, 'error');
    if (r.status === 'fulfilled') setReviews(r.value);
    setReviewsError(r.status === 'rejected' ? errorMessage(r.reason) : '');
    setLoading(false);
  }, [notify]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const changeStatus = useCallback(async (order, status) => {
    if (order.status === status) return;
    const prev = order.status;
    const apply = (s) => {
      setOrders((os) => os.map((x) => (x._id === order._id ? { ...x, status: s } : x)));
      setOpenOrder((cur) => (cur && cur._id === order._id ? { ...cur, status: s } : cur));
    };
    apply(status);
    try {
      await adminApi.updateOrderStatus(order._id, status);
      notify(`Order marked ${status}`);
    } catch (err) {
      apply(prev);
      notify(errorMessage(err), 'error');
    }
  }, [notify]);

  const logout = () => {
    localStorage.removeItem('token');
    window.location.href = '/';
  };

  const openCount = orders.filter((o) => OPEN_STATUSES.includes(o.status)).length;
  const waiting = (reviews || []).filter((r) => r.status === 'pending').length;
  const current = NAV.find((n) => n.id === section) || NAV[0];

  return (
    <div className={`adm-app ${navOpen ? 'is-nav-open' : ''}`}>
      <aside className="adm-side" aria-label="Admin navigation">
        <div className="adm-brand">
          <Link href="/" className="adm-brand-logo" aria-label="FreshFromFarms store">
            <img src="/brand/logo-white.webp" alt="FreshFromFarms" width="596" height="471" />
          </Link>
          <span className="adm-brand-tag">Admin</span>
          <button type="button" className="adm-icon-btn adm-side-close" onClick={() => setNavOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <p className="adm-nav-label">Manage</p>
        <nav className="adm-nav">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <a
                key={n.id}
                href={`#${n.id}`}
                className={section === n.id ? 'is-active' : ''}
                aria-current={section === n.id ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); goTo(n.id); }}
              >
                <span className="adm-nav-icon"><Icon size={18} /></span>
                <span className="adm-nav-text">
                  <span>{n.label}</span>
                  <small>{n.hint}</small>
                </span>
                {n.id === 'reviews' && waiting > 0 && <em className="adm-nav-count" aria-label={`${waiting} need approval`}>{waiting}</em>}
                {n.id === 'orders' && openCount > 0 && <em className="adm-nav-count" aria-label={`${openCount} need action`}>{openCount}</em>}
              </a>
            );
          })}
        </nav>
        <div className="adm-side-foot">
          <Link href="/" className="adm-side-store">
            <ExternalLink size={16} />
            <span>View live store</span>
          </Link>
          <div className="adm-side-me">
            <Avatar name={me.displayName || me.email} src={me.picture} />
            <span className="adm-side-me-text">
              <strong>{me.displayName || 'Admin'}</strong>
              <small>{me.email}</small>
            </span>
            <button type="button" className="adm-side-logout" onClick={logout} aria-label="Log out" title="Log out"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      <button type="button" className="adm-scrim" aria-label="Close menu" tabIndex={-1} onClick={() => setNavOpen(false)} />

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="adm-icon-btn adm-burger" onClick={() => setNavOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <h1>{current.label}</h1>
          <div className="adm-top-actions">
            <button type="button" className="adm-btn is-ghost" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'adm-spin' : ''} /> <span className="adm-hide-sm">Refresh</span>
            </button>
            <div className="adm-me" title={me.email}>
              <Avatar name={me.displayName || me.email} src={me.picture} />
              <span className="adm-hide-sm">{me.displayName || me.email}</span>
            </div>
          </div>
        </header>

        <main className="adm-content" key={refreshKey}>
          {section === 'overview' && <Overview orders={orders} onOpenOrder={setOpenOrder} goTo={goTo} />}
          {section === 'orders' && <Orders orders={orders} loading={loading} onOpenOrder={setOpenOrder} onStatusChange={changeStatus} />}
          {section === 'products' && <Products products={products} setProducts={setProducts} loading={loading} />}
          {section === 'coupons' && <Coupons />}
          {section === 'reviews' && <Reviews reviews={reviews} setReviews={setReviews} error={reviewsError} />}
          {section === 'customers' && <Customers />}
          {section === 'settings' && <Settings products={products} />}
        </main>
      </div>

      <OrderDrawer order={openOrder} onClose={() => setOpenOrder(null)} onStatusChange={changeStatus} />
    </div>
  );
}

function Gate({ title, text, action }) {
  return (
    <div className="adm-gate">
      <div className="adm-gate-card">
        <span className="adm-gate-icon"><ShieldAlert size={26} /></span>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="adm-gate-actions">{action}<Link href="/" className="adm-btn is-ghost">Back to store</Link></div>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [state, setState] = useState({ status: 'loading', me: null, error: '' });

  const check = useCallback(() => {
    setState({ status: 'loading', me: null, error: '' });
    adminApi.me()
      .then((me) => setState({ status: me?.isAdmin ? 'ok' : me ? 'denied' : 'anon', me, error: '' }))
      .catch((err) => {
        const code = err?.response?.status;
        setState({ status: code === 401 || code === 403 ? 'anon' : 'error', me: null, error: errorMessage(err) });
      });
  }, []);

  useEffect(() => { check(); }, [check]);

  if (state.status === 'loading') {
    return <div className="adm-gate"><div className="adm-loader" aria-label="Loading admin" /></div>;
  }
  if (state.status === 'anon') {
    return <Gate title="Sign in to continue" text="The admin console is only for store administrators." action={<Link href="/login" className="adm-btn">Sign in</Link>} />;
  }
  if (state.status === 'denied') {
    return <Gate title="No admin access" text={`You're signed in as ${state.me.email}, which isn't an admin account.`} action={<Link href="/login" className="adm-btn">Switch account</Link>} />;
  }
  if (state.status === 'error') {
    return <Gate title="Couldn't reach the server" text={state.error} action={<button type="button" className="adm-btn" onClick={check}>Try again</button>} />;
  }
  return (
    <ToastProvider>
      <Console me={state.me} />
    </ToastProvider>
  );
}
