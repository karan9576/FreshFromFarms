const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  email: { type: String, required: true },
  items: [
    {
      name: { type: String, required: true },
      weight: { type: String, required: true },
      price: { type: Number, required: true },
      quantity: { type: Number, required: true }
    }
  ],
  totalAmount: { type: Number, required: true },
  phone: { type: String, required: true },
  addressLine1: { type: String, required: true },
  addressLine2: { type: String },
  city: { type: String, required: true },
  state: { type: String, required: true },
  pincode: { type: String, required: true },
  // Unique: one payment (Razorpay order) can only ever create one order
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
