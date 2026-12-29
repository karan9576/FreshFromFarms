const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  email: { type: String, required: true },
  items: [
    {
      // Finds the product again after a rename. Orders from before 29 December 2026 have only the name.
      product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      name: { type: String, required: true },
      weight: { type: String, required: true },
      price: { type: Number, required: true },
      quantity: { type: Number, required: true }
    }
  ],
  // What the customer pays: items - discount + delivery. Orders from before coupons have neither.
  totalAmount: { type: Number, required: true },
  couponCode: { type: String },
  couponNote: { type: String }, // set when a paid order broke a coupon rule; shown to the admin
  discount: { type: Number, default: 0 },
  deliveryCharge: { type: Number, default: 0 },
  phone: { type: String, required: true },
  addressLine1: { type: String, required: true },
  addressLine2: { type: String },
  city: { type: String, required: true },
  state: { type: String, required: true },
  pincode: { type: String, required: true },
  // Unique index is managed by data/ensureOrderIndex.js (it replaces an older non-unique one)
  razorpayOrderId: { type: String, required: true },
  razorpayPaymentId: { type: String, required: true },
  status: {
    type: String,
    enum: ['Paid', 'Pending (COD)', 'Pending', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'],
    default: 'Paid'
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
