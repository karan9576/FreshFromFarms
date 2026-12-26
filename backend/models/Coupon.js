const mongoose = require('mongoose');

// A discount code managed in the admin panel (Admin > Coupons).
// How often a code was used is counted from the orders that carry it, so no counter is kept here.
const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]{3,20}$/ },
  type: { type: String, enum: ['percent', 'flat'], required: true },
  value: { type: Number, required: true, min: 1 },
  minOrder: { type: Number, default: 0, min: 0 },
  maxDiscount: { type: Number, min: 1 }, // percent codes only
  expiresAt: { type: Date },
  usageLimit: { type: Number, min: 1 }, // total orders, all customers together
  firstOrderOnly: { type: Boolean, default: false },
  oncePerCustomer: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  showOnSite: { type: Boolean, default: false } // announced in the top bar, newsletter and assistant
}, { timestamps: true });

module.exports = mongoose.model('Coupon', couponSchema);
