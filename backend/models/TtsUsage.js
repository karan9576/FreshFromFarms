const mongoose = require('mongoose');

// Characters sent to Google Chirp 3 HD per calendar month (UTC), so the voice agent stays in Google's free tier.
const ttsUsageSchema = new mongoose.Schema({
  month: { type: String, required: true, unique: true }, // e.g. "2026-12"
  chars: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('TtsUsage', ttsUsageSchema);
