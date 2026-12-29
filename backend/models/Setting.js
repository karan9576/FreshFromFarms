const mongoose = require('mongoose');

// Shop settings changed in the admin panel (Admin > Settings). There is one record, with _id 'shop'.
const settingSchema = new mongoose.Schema({
  _id: { type: String, default: 'shop' },
  minOrderPacks: { type: Number, min: 1, max: 100 }
}, { timestamps: true });

module.exports = mongoose.model('Setting', settingSchema);
