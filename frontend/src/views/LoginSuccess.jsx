'use client';

import React, { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import axios from 'axios';

import { getApiUrl } from '../utils/api';

export default function LoginSuccess({ setUser }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    // Run once: clearing the token from the URL below changes searchParams,
    // which would re-run this effect without a token and flash an error.
    if (started.current) return;
    started.current = true;

    // Token arrives in the URL fragment (never sent to servers); query kept for older backends
    const hashToken = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.hash.slice(1)).get('token')
      : null;
    const urlToken = hashToken || searchParams.get('token');
    // If the page re-mounts after the token was stripped from the URL, use the saved one
    const token = urlToken || localStorage.getItem('token');
    if (token) {
      if (urlToken) localStorage.setItem('token', urlToken);
      // Remove the token from the address bar / history
      window.history.replaceState(null, '', window.location.pathname);
      
      // Fetch user profile immediately using the token
      const fetchUser = async () => {
        try {
          const cleanApiURL = getApiUrl();
          const res = await axios.get(`${cleanApiURL}/auth/current_user`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (setUser) setUser(res.data);
          
          // Redirect: Admin goes to admin dashboard, regular goes to home page
          if (res.data.isAdmin) {
            router.replace('/admin');
          } else {
            router.replace('/');
          }
        } catch (err) {
          console.error('Error fetching user after token login:', err);
          router.replace(`/login?error=token_fetch_failed&msg=${encodeURIComponent(err.response?.data?.message || err.message)}`);
        }
      };
      
      fetchUser();
    } else {
      router.replace('/login?error=no_token_provided');
    }
  }, [searchParams, router, setUser]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', gap: '1.2rem', backgroundColor: 'var(--bg-light)' }}>
      <div className="spinner"></div>
      <h3 style={{ color: 'var(--bg-dark)', fontWeight: 700, fontFamily: 'Outfit, sans-serif' }}>Completing login...</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Securing your session details...</p>
    </div>
  );
}
