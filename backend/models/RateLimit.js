const mongoose = require('mongoose');

// Shared counters for rate limiting and visit de-duplication.
// Every server instance (Vercel can run several at once) sees the same counts.
// MongoDB deletes each record once expiresAt has passed (TTL index).
const rateLimitSchema = new mongoose.Schema({
  _id: { type: String },            // e.g. "pub:1.2.3.4:1234", "authip:1.2.3.4", "visit:1.2.3.4:5678"
  count: { type: Number, default: 0 },
  lastAttempt: { type: Date },
  expiresAt: { type: Date, required: true }
}, { versionKey: false });

rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.RateLimit || mongoose.model('RateLimit', rateLimitSchema);
