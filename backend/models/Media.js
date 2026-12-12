const mongoose = require('mongoose');

// Images uploaded from the admin panel, stored in the database so they survive redeploys.
const mediaSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  contentType: { type: String, enum: ['image/webp', 'image/jpeg', 'image/png'], required: true },
  size: { type: Number, required: true },
  data: { type: Buffer, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Media', mediaSchema);
