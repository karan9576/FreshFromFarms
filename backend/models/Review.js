const mongoose = require('mongoose');

const STATUSES = ['pending', 'approved', 'hidden'];

const reviewSchema = new mongoose.Schema({
  // "<order id>-<product id>": MongoDB itself then allows one review per product per order.
  // It holds the order id, so it must never be sent to the public.
  _id: { type: String },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true }, // as written on the order
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  name: { type: String, required: true },        // shown on the website
  rating: { type: Number, required: true, min: 1, max: 5 },
  text: { type: String, required: true },
  status: { type: String, enum: STATUSES, default: 'pending' }
}, { timestamps: true });

reviewSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Review', reviewSchema);
