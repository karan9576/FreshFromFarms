const crypto = require('crypto');
const CouponHold = require('../models/CouponHold');
const Order = require('../models/Order');

const PAY_WINDOW_SEC = 10 * 60;                    // how long the payment window stays open
const HOLD_MS = (PAY_WINDOW_SEC + 2 * 60) * 1000;  // a little longer, for the confirmation
const STARTING_MS = 60 * 1000;                     // until the payment has been created

const notCancelled = { $ne: 'Cancelled' };
const isLimited = (c) => !!(c && (c.firstOrderOnly || c.oncePerCustomer || c.usageLimit));

const minutesLeft = (hold) => Math.max(1, Math.ceil((new Date(hold.expiresAt).getTime() - Date.now()) / 60000));

// Reserves the coupon for this checkout. Returns one of:
//   { token }            reserved: create the payment, then call attach()
//   { reuseOrderId }     the same cart already has an open payment: use that one again
//   { error }            in use by another open checkout, or no uses left
//   {}                   nothing to reserve
const acquire = async ({ coupon, user, cartKey }) => {
  if (!isLimited(coupon)) return {};
  const token = crypto.randomBytes(12).toString('hex');
  // Every first-order code shares one key: a customer has only one first order.
  const key = coupon.firstOrderOnly ? `first:${user._id}`
    : coupon.oncePerCustomer ? `once:${coupon.code}:${user._id}`
      // Total-limit codes: one per customer and cart, so reopening a cart does not use up a place
      : user ? `use:${coupon.code}:${user._id}:${cartKey}` : `use:${token}`;
  const now = new Date();
  try {
    // Takes a free or expired reservation. If a live one exists, the insert hits its _id.
    await CouponHold.findOneAndUpdate(
      { _id: key, expiresAt: { $lte: now } },
      { $set: { token, code: coupon.code, cartKey, expiresAt: new Date(now.getTime() + STARTING_MS) }, $unset: { orderId: 1, opens: 1 } },
      { upsert: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    const held = await CouponHold.findById(key).lean();
    if (held?.orderId && held.code === coupon.code && held.cartKey === cartKey) return { reuseOrderId: held.orderId };
    return { error: `You already started a payment with this code. Go back to that cart to continue it, or try again in ${held ? minutesLeft(held) : 1} min.` };
  }

  if (coupon.usageLimit) {
    const [used, held] = await Promise.all([
      Order.countDocuments({ couponCode: coupon.code, status: notCancelled }),
      CouponHold.countDocuments({ code: coupon.code, expiresAt: { $gt: now } })
    ]);
    if (used + held > coupon.usageLimit) {
      await release({ token });
      return { error: 'The last uses of this code are being paid for right now. Please try again in a few minutes.' };
    }
  }
  return { token };
};

const attach = (token, orderId) => CouponHold.updateOne({ token }, { $set: { orderId, opens: 1, expiresAt: new Date(Date.now() + HOLD_MS) } });
const extend = (orderId) => CouponHold.updateOne({ orderId }, { $set: { expiresAt: new Date(Date.now() + HOLD_MS) }, $inc: { opens: 1 } });
// One payment window was closed. The code is free again once no window shows that payment.
const closeWindow = async (orderId) => {
  await CouponHold.updateOne({ orderId }, { $inc: { opens: -1 } });
  await CouponHold.deleteOne({ orderId, opens: { $lte: 0 } });
};

// by = { token } or { orderId }. Safe to repeat; a leftover reservation expires by itself.
const release = (by) => CouponHold.deleteOne(by).catch((err) => console.error('[Coupons] Could not release a reservation:', err.message));

// A payment that has gone through is always recorded. If it still broke a coupon rule (for
// example an old payment window finished late), say so on the order for the admin to decide.
const overuseNote = async (order, checkout) => {
  const c = checkout.coupon;
  if (!c?.code) return null;
  const emails = [checkout.userEmail, order.email].filter(Boolean).map((e) => e.toLowerCase());
  const others = { _id: { $ne: order._id }, status: notCancelled, $or: [{ user: checkout.user }, { email: { $in: emails } }] };
  if (checkout.user) {
    if (c.firstOrderOnly && await Order.exists(others)) return 'First-order code, but this customer has another order.';
    if (c.oncePerCustomer && await Order.exists({ ...others, couponCode: c.code })) return 'This customer has used this code on another order.';
  }
  if (c.usageLimit && await Order.countDocuments({ couponCode: c.code, status: notCancelled }) > c.usageLimit) return 'This code has passed its total number of uses.';
  return null;
};

module.exports = { PAY_WINDOW_SEC, isLimited, acquire, attach, extend, closeWindow, release, overuseNote };
