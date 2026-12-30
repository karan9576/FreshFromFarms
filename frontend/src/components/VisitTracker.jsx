'use client';

import { useEffect } from 'react';
import { getApiUrl } from '../utils/api';
import { trackPage } from '../lib/track';

// Tells the backend that a page was opened, for the visit figures in the admin overview.
// It uses no cookie. The sign-in is sent only so that admins are left out of the count.
export default function VisitTracker({ pathname }) {
  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin') || pathname.startsWith('/login-success')) return;
    trackPage();
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams(window.location.search);
      fetch(`${getApiUrl()}/visit`, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          path: pathname,
          referrer: document.referrer.slice(0, 500),
          utm: (params.get('utm_source') || (params.has('gclid') ? 'gclid' : '')).slice(0, 60),
        }),
      }).catch(() => {});
    } catch { /* counting must never disturb the shop */ }
  }, [pathname]);
  return null;
}
