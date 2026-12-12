const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Media = require('../models/Media');

// Public: serve an uploaded image. Ids never change, so it can be cached for a long time.
router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  try {
    const m = await Media.findById(req.params.id);
    if (!m) return res.status(404).end();
    res.set({ 'Content-Type': m.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    res.send(m.data);
  } catch {
    res.status(500).end();
  }
});

module.exports = router;
