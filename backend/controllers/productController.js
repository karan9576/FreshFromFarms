const mongoose = require('mongoose');
const Product = require('../models/Product');
const { approvedReviews } = require('./reviewController');

// Public catalogue: only products the admin has made visible, in the admin's order.
exports.getProducts = async (req, res) => {
  try {
    const products = await Product.find({ visible: { $ne: false } }).sort({ sortOrder: 1, createdAt: 1 });
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Look up by web address (slug) or database id.
exports.getProductById = async (req, res) => {
  try {
    const key = String(req.params.id || '').toLowerCase();
    const query = mongoose.isValidObjectId(key) ? { _id: key } : { slug: key };
    const product = await Product.findOne({ ...query, visible: { $ne: false } });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    // Left out if they can't be read, so the page never says "no reviews" by mistake.
    const reviews = await approvedReviews(product._id).catch((err) => {
      console.error('Load reviews error:', err.message);
    });
    res.json({ ...product.toObject(), reviews });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
