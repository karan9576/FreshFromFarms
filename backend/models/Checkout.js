const mongoose = require('mongoose');

// The bill and delivery address agreed when a payment was started. Confirmation records exactly this, so a product
// that is repriced, hidden or deleted while the customer is paying never loses a paid order.
// Old ones are removed automatically (Razorpay can confirm a payment days later).
const checkoutSchema = new mongoose.Schema({
  _id: { type: String }, // Razorpay order id
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userEmail: { type: String },
  items: [{ _id: false, product: mongoose.Schema.Types.ObjectId, name: String, weight: String, price: Number, quantity: Number }],
  // Lets the webhook save the order when the customer's browser never comes back
  shipping: { _id: false, email: String, phone: String, addressLine1: String, addressLine2: String, city: String, state: String, pincode: String },
  discount: { type: Number, default: 0 },
  delivery: { type: Number, default: 0 },
  total: { type: Number, required: true },
  coupon: { // the rules as they were at that moment
    code: String,
    firstOrderOnly: Boolean,
    oncePerCustomer: Boolean,
    usageLimit: Number
  },
  expiresAt: { type: Date, required: true }
}, { versionKey: false });

checkoutSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Checkout', checkoutSchema);
