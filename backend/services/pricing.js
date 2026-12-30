const Coupon = require('../models/Coupon');
const Order = require('../models/Order');

// Delivery: free from this order value, otherwise a share of the item total.
// The cart shows the same rule from frontend/src/data/delivery.js. Keep both in step.
const FREE_DELIVERY_FROM = 499;
const DELIVERY_PERCENT = 5;

// Based on the item total before any coupon, so using a code never removes free delivery.
const deliveryCharge = (subtotal) => (subtotal >= FREE_DELIVERY_FROM ? 0 : Math.round(subtotal * DELIVERY_PERCENT / 100));

// True when even the smallest order allowed has free delivery. products: the catalogue from the database.
// The website's copy is in frontend/src/data/delivery.js.
const freeOnEveryOrder = (minOrder, products) => {
  const prices = (products || []).filter((p) => p.status === 'available')
    .flatMap((p) => (p.variants?.length ? p.variants.map((v) => v.price) : [p.price])).filter((n) => n > 0);
  return minOrder > 0 && prices.length > 0 && deliveryCharge(Math.min(...prices) * minOrder) === 0;
};

const couponDiscount = (coupon, subtotal) => {
  let off = coupon.type === 'percent' ? Math.round(subtotal * coupon.value / 100) : coupon.value;
  if (coupon.type === 'percent' && coupon.maxDiscount) off = Math.min(off, coupon.maxDiscount);
  return Math.max(0, Math.min(off, subtotal - 1)); // the payment gateway cannot take an amount of 0
};

const amountOff = (c, money = (n) => `₹${n}`) => (c.type === 'percent' ? `${c.value}% off` : `${money(c.value)} off`);

// "10% off your first order of ₹300 or more (up to ₹100)"
const couponLabel = (c, money = (n) => `₹${n}`) => [
  amountOff(c, money),
  c.firstOrderOnly ? 'your first order' : c.minOrder ? 'orders' : 'your order',
  c.minOrder ? `of ${money(c.minOrder)} or more` : '',
  c.type === 'percent' && c.maxDiscount ? `(up to ${money(c.maxDiscount)})` : ''
].filter(Boolean).join(' ');

const cleanCode = (v) => (typeof v === 'string' ? v.trim().toUpperCase().slice(0, 40) : '');
const counted = { $ne: 'Cancelled' };
const isExpired = (c) => !!c.expiresAt && new Date(c.expiresAt).getTime() < Date.now();
const isUsedUp = async (c) => !!c.usageLimit && (await Order.countDocuments({ couponCode: c.code, status: counted })) >= c.usageLimit;

// Checks a typed code for this cart and customer. Returns { coupon, discount } or { error }.
const checkCoupon = async (code, { subtotal, user }) => {
  const coupon = await Coupon.findOne({ code }).lean();
  if (!coupon || !coupon.active) return { error: 'This coupon code is not valid.' };
  if (isExpired(coupon)) return { error: 'This coupon code has expired.' };
  if (subtotal < coupon.minOrder) return { error: `Add ₹${coupon.minOrder - subtotal} more to use this code (minimum order ₹${coupon.minOrder}).` };
  if (coupon.firstOrderOnly || coupon.oncePerCustomer) {
    // Needs an account: a typed email can be anyone's, so it cannot prove a first order.
    if (!user) return { error: 'Please sign in to use this coupon code.' };
    const mine = { status: counted, $or: [{ user: user._id }, { email: String(user.email || '').toLowerCase() }] };
    if (coupon.firstOrderOnly && await Order.exists(mine)) return { error: 'This code is only for your first order.' };
    if (coupon.oncePerCustomer && await Order.exists({ ...mine, couponCode: coupon.code })) return { error: 'You have already used this code.' };
  }
  if (await isUsedUp(coupon)) return { error: 'This coupon code has been fully used.' };
  return { coupon, discount: couponDiscount(coupon, subtotal) };
};

// The full bill for an item total. A refused code comes back as couponError and gives no discount.
const buildBill = async (subtotal, { couponCode, user } = {}) => {
  const delivery = deliveryCharge(subtotal);
  const code = cleanCode(couponCode);
  const checked = code ? await checkCoupon(code, { subtotal, user }) : {};
  const discount = checked.discount || 0;
  return {
    subtotal,
    discount,
    delivery,
    total: subtotal - discount + delivery,
    coupon: checked.coupon ? { code: checked.coupon.code, label: couponLabel(checked.coupon) } : null,
    couponError: checked.error || null,
    rules: checked.coupon || null // server only: the full coupon, for reserving it
  };
};

// The code to announce on the website: the newest one marked "show on the website" that still works.
// null when there is none, so the site never advertises a code that checkout would refuse.
const getSiteOffer = async () => {
  try {
    const list = await Coupon.find({ active: true, showOnSite: true }).sort({ createdAt: -1 }).limit(20).lean();
    for (const c of list) if (!isExpired(c) && !(await isUsedUp(c))) return c;
  } catch (err) {
    console.warn('[Coupons] Could not load the site offer:', err.message);
  }
  return null;
};

module.exports = {
  FREE_DELIVERY_FROM, DELIVERY_PERCENT, deliveryCharge, freeOnEveryOrder, couponDiscount, amountOff, couponLabel,
  cleanCode, isExpired, checkCoupon, buildBill, getSiteOffer
};
