const mongoose = require('mongoose');

// A limited coupon reserved for one open payment, so the same customer cannot start
// several discounted payments at once. See services/couponHold.js.
const couponHoldSchema = new mongoose.Schema({
  _id: { type: String }, // one per customer and rule, which is what makes the reservation exclusive
  token: { type: String, required: true },
  code: { type: String, required: true, index: true },
  cartKey: { type: String, required: true },
  orderId: { type: String, index: true }, // set once the Razorpay order exists
  opens: { type: Number, default: 0 },    // payment windows showing that order (two tabs can share one)
  expiresAt: { type: Date, required: true }
}, { versionKey: false });

couponHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('CouponHold', couponHoldSchema);
