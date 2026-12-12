const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat('en-IN');

export const inr = (n) => inrFmt.format(Number(n) || 0);
export const num = (n) => numFmt.format(Number(n) || 0);

// 1,284 / 12.9K / 4.2M
export const compact = (n) => {
  const v = Number(n) || 0;
  if (Math.abs(v) < 10000) return numFmt.format(Math.round(v));
  if (Math.abs(v) < 1e6) return `${(v / 1e3).toFixed(v < 1e5 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
};

export const date = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const dateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';

export const shortDay = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const shortId = (id = '') => `#${String(id).slice(-6).toUpperCase()}`;

export const isCod = (order) => String(order?.razorpayOrderId || '').startsWith('COD_');
