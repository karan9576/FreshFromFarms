const mongoose = require('mongoose');

const statSchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true }, // Indian day, YYYY-MM-DD (utils/day.js)
  visits: { type: Number, default: 0 },
  visitors: { type: Number, default: 0 },
  pageViews: { type: Number, default: 0 },
  sources: { type: Map, of: Number }, // e.g. { Google: 12, Direct: 4 }, see services/visits.js
  devices: { type: Map, of: Number },
  pages: { type: Map, of: Number },
  signups: { type: Number, default: 0 },
  revenue: { type: Number, default: 0 }
});

module.exports = mongoose.model('Stat', statSchema);
