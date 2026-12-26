import { getApiUrl } from '../utils/api';

// The coupon announced on the website: { code, short, label }, or null when there is none.
// It comes from Admin > Coupons, so the site never advertises a code that does not work.
export async function fetchOffer() {
  try {
    const res = await fetch(`${getApiUrl()}/coupons/offer`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    return (await res.json()).offer || null;
  } catch {
    return null;
  }
}
