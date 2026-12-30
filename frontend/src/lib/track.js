// Shop events for Google Analytics and the Meta Pixel: product views, cart, checkout and paid orders.
// Never pass a customer's name, phone, email or address to these functions.
// Without NEXT_PUBLIC_META_PIXEL_ID nothing is loaded from Meta. It is read when the site is built.

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-RJD0MW8LK9';
const PIXEL_ID = /^\d+$/.test((process.env.NEXT_PUBLIC_META_PIXEL_ID || '').trim()) ? process.env.NEXT_PUBLIC_META_PIXEL_ID.trim() : '';

// Not counted: the admin console, and the page whose address briefly holds a sign-in token.
const NOT_COUNTED = '^/(admin|login-success)(/|$)';
const isCounted = () => typeof window !== 'undefined' && !new RegExp(NOT_COUNTED).test(window.location.pathname);

// Runs in <head>, so that Google is set up before any event is sent. Google checks "ga-disable-<id>"
// before it sends anything, so the answer has to follow the page the visitor is on now.
// A form sent before the page is ready puts its fields in the address: those are removed first.
// The empty "user_data" stops Google from reading the email and phone boxes on the page by itself
// (it would add a scrambled copy of them to its events). It must come before "config".
export const GA_SCRIPT = `if(/[?&](name|phone|email|password)=/i.test(location.search))history.replaceState(history.state,'',location.pathname);
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
Object.defineProperty(window,'ga-disable-${GA_ID}',{get:function(){return new RegExp('${NOT_COUNTED}').test(location.pathname)}});
gtag('js',new Date());
gtag('set','user_data',{});
gtag('config','${GA_ID}');`;

// Meta's base code, loaded the first time it is needed.
function pixel() {
  if (!PIXEL_ID) return null;
  if (!window.fbq) {
    const fbq = function () { if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments); else fbq.queue.push(arguments); };
    window.fbq = fbq;
    window._fbq = window._fbq || fbq;
    Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue: [] });
    fbq.disablePushState = true; // trackPage below counts pages, so that /admin is left out
    fbq.allowDuplicatePageViews = true; // without this Meta counts only the first page of a visit
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
    fbq('set', 'autoConfig', false, PIXEL_ID); // no automatic button and page events
    fbq('init', PIXEL_ID);
  }
  return window.fbq;
}

// Google counts pages by itself.
export function trackPage() {
  try {
    if (isCounted()) pixel()?.('track', 'PageView');
  } catch { /* counting must never disturb the shop */ }
}

// items: { id, name, weight, price, quantity }. id is the product's web address name, the same as its sku in the page data.
function send(googleName, metaName, value, items, orderId) {
  try {
    if (!isCounted()) return;
    window.gtag?.('event', googleName, {
      ...(orderId && { transaction_id: orderId }),
      currency: 'INR',
      value,
      items: items.map((i) => ({ item_id: i.id, item_name: i.name, item_variant: i.weight, price: i.price, quantity: i.quantity })),
    });
    pixel()?.('track', metaName, {
      currency: 'INR',
      value,
      content_type: 'product',
      content_ids: [...new Set(items.map((i) => i.id))],
      contents: items.map((i) => ({ id: i.id, name: i.name, pack_size: i.weight, item_price: i.price, quantity: i.quantity })),
      num_items: items.reduce((sum, i) => sum + i.quantity, 0),
    }, orderId ? { eventID: orderId } : undefined);
  } catch { /* counting must never disturb the shop */ }
}

export const trackView = (item) => send('view_item', 'ViewContent', item.price, [{ ...item, quantity: 1 }]);
export const trackAdd = (item) => send('add_to_cart', 'AddToCart', item.price * item.quantity, [item]);
export const trackCheckout = (value, items) => send('begin_checkout', 'InitiateCheckout', value, items);

// Once per order in this browser, even after a refresh or a repeated confirmation.
const SENT_KEY = 'fff_counted_orders';
const sent = new Set();
export function trackPurchase(orderId, value, items) {
  if (!orderId || sent.has(orderId)) return;
  sent.add(orderId);
  try {
    const before = JSON.parse(localStorage.getItem(SENT_KEY) || '[]');
    if (before.includes(orderId)) return;
    localStorage.setItem(SENT_KEY, JSON.stringify([...before, orderId].slice(-20)));
  } catch { /* storage is off: "sent" still covers this page */ }
  send('purchase', 'Purchase', value, items, orderId);
}
