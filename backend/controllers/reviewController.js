const Order = require('../models/Order');
const Product = require('../models/Product');
const Review = require('../models/Review');
const { EMAIL_REGEX, OBJECT_ID_REGEX } = require('../middleware/inputValidator');

const MAX_SHOWN = 50;
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const text = (v, min, max) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s.length >= min && s.length <= max ? s : null;
};
// Any text is allowed and kept as typed: every place that shows it escapes it.

// Only someone who received the product can review it: the order must be theirs (signed in, or
// the order's email address), be delivered, and contain the product.
exports.createReview = async (req, res) => {
  const bad = (message, code = 400) => res.status(code).json({ message });
  try {
    const { orderId, item, rating, email } = req.body || {};
    const words = text(req.body?.text, 10, 1000);
    const name = text(req.body?.name, 2, 40);
    if (typeof orderId !== 'string' || !OBJECT_ID_REGEX.test(orderId)) return bad('This order could not be found.');
    if (typeof item !== 'string' || !item) return bad('Please choose a product to review.');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad('Please choose 1 to 5 stars.');
    if (!words) return bad('Please write 10 to 1000 characters.');
    if (!name) return bad('Please enter a name of 2 to 40 characters.');

    const owner = [];
    if (req.user) owner.push({ user: req.user._id });
    if (email !== undefined) {
      if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) return bad('Please enter the email used for the order.');
      owner.push({ email: new RegExp(`^${escapeRegex(email.trim())}$`, 'i') });
    }
    const order = owner.length && await Order.findOne({ _id: orderId, $or: owner });
    if (!order) return bad('This order could not be found.', 404);
    if (order.status !== 'Delivered') return bad('You can review a product after it is delivered.');
    const bought = order.items.find((i) => i.name === item);
    if (!bought) return bad('This product is not in the order.');
    const product = await Product.findOne(bought.product ? { _id: bought.product } : { name: item }).lean();
    if (!product) return bad('This product is no longer in our shop.');

    await Review.create({ _id: `${order._id}-${product._id}`, product: product._id, productName: item, order: order._id, name, rating, text: words });
    res.status(201).json({ message: 'Thank you! Your review will appear on the product page once we have checked it.' });
  } catch (error) {
    if (error.code === 11000) return bad('You have already reviewed this product for this order.', 409);
    console.error('Create review error:', error.message);
    res.status(500).json({ message: 'Your review could not be saved. Please try again.' });
  }
};

// Adds the names of the products already reviewed to each order.
exports.withReviewed = async (orders) => {
  const done = await Review.find({ order: { $in: orders.map((o) => o._id) } }, { order: 1, productName: 1 }).lean();
  return orders.map((o) => ({
    ...(o.toObject ? o.toObject() : o),
    reviewed: done.filter((r) => String(r.order) === String(o._id)).map((r) => r.productName)
  }));
};

// Approved reviews of one product, for its page. The average and the count come from all of them.
exports.approvedReviews = async (productId) => {
  const all = await Review.find({ product: productId, status: 'approved' }).sort({ createdAt: -1 }).lean();
  return {
    count: all.length,
    average: all.length ? Math.round(all.reduce((n, r) => n + r.rating, 0) / all.length * 10) / 10 : null,
    list: all.slice(0, MAX_SHOWN).map(({ name, rating, text: words, createdAt }) => ({ name, rating, text: words, date: createdAt }))
  };
};

// Admin
exports.checkReviewId = (req, res, next) => (/^[0-9a-f]{24}-[0-9a-f]{24}$/i.test(req.params.id) ? next() : res.status(400).json({ message: 'Invalid review.' }));

exports.listReviews = async (req, res) => {
  try {
    res.json(await Review.find().sort({ createdAt: -1 }).lean());
  } catch (error) {
    res.status(500).json({ message: 'Error loading reviews.' });
  }
};

// Only the status can change: the customer's words and stars are never edited.
exports.updateReview = async (req, res) => {
  try {
    const status = req.body?.status;
    if (!Review.STATUSES.includes(status)) return res.status(400).json({ message: 'Unknown review status.' });
    const review = await Review.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' }).lean();
    if (!review) return res.status(404).json({ message: 'Review not found.' });
    res.json(review);
  } catch (error) {
    res.status(500).json({ message: 'Error saving the review.' });
  }
};

exports.deleteReview = async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found.' });
    res.json({ message: 'Review deleted.' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting the review.' });
  }
};
