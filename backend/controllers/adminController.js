const Stat = require('../models/Stat');
const Product = require('../models/Product');
const Media = require('../models/Media');
const mongoose = require('mongoose');
const User = require('../models/User');
const Order = require('../models/Order');
const visits = require('../services/visits');
const { dayKey } = require('../utils/day');

const OPEN_STATUSES = ['Paid', 'Pending (COD)', 'Pending', 'Processing', 'Packed', 'Shipped', 'Out for Delivery'];
const DAY_MS = 24 * 60 * 60 * 1000;

exports.getStats = async (req, res, next) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);
    const since = new Date(new Date(`${dayKey()}T00:00:00+05:30`).getTime() - (days - 1) * DAY_MS);
    const sinceKey = dayKey(since);

    const [allStats, totalUsers, newUsers, orders] = await Promise.all([
      // this period and the one before it, to compare visits
      Stat.find({ date: { $gte: dayKey(since.getTime() - days * DAY_MS) } }).sort({ date: 1 }).lean(),
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: since } }),
      Order.find({}, { items: 1, totalAmount: 1, status: 1, createdAt: 1 }).lean()
    ]);

    const stats = allStats.filter(s => s.date >= sinceKey);
    const traffic = await visits.summarize(stats);

    const counted = orders.filter(o => o.status !== 'Cancelled');
    const totalRevenue = counted.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    const statusCounts = {};
    orders.forEach(o => { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });

    // One row per day for the selected range, zero-filled
    const series = [];
    const byDay = {};
    for (let i = 0; i < days; i++) {
      const key = dayKey(since.getTime() + i * DAY_MS);
      byDay[key] = { date: key, visits: 0, signups: 0, orders: 0, revenue: 0 };
      series.push(byDay[key]);
    }
    stats.forEach(s => { if (byDay[s.date]) { byDay[s.date].visits = s.visits || 0; byDay[s.date].signups = s.signups || 0; } });
    counted.forEach(o => {
      const k = dayKey(o.createdAt);
      if (byDay[k]) { byDay[k].orders += 1; byDay[k].revenue += o.totalAmount || 0; }
    });

    const productMap = {};
    counted.forEach(o => (o.items || []).forEach(i => {
      const k = i.name || 'Unknown';
      productMap[k] = productMap[k] || { name: k, quantity: 0, revenue: 0 };
      productMap[k].quantity += i.quantity || 0;
      productMap[k].revenue += (i.price || 0) * (i.quantity || 0);
    }));
    const topProducts = Object.values(productMap).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    const rangeRevenue = series.reduce((s, d) => s + d.revenue, 0);
    const rangeOrders = series.reduce((s, d) => s + d.orders, 0);

    res.json({
      days,
      totals: {
        revenue: totalRevenue,
        orders: orders.length,
        openOrders: orders.filter(o => OPEN_STATUSES.includes(o.status)).length,
        avgOrderValue: counted.length ? Math.round(totalRevenue / counted.length) : 0,
        users: totalUsers,
        newUsers,
        rangeRevenue,
        rangeOrders,
        rangeVisits: traffic.visits
      },
      traffic: {
        visits: traffic.visits,
        visitors: traffic.visitors,
        pageViews: traffic.pageViews,
        previousVisits: allStats.filter(s => s.date < sinceKey).reduce((n, s) => n + (s.visits || 0), 0),
        // orders per 100 visits
        conversion: traffic.visits ? Math.round((rangeOrders / traffic.visits) * 1000) / 10 : null,
        sources: traffic.sources,
        devices: traffic.devices,
        pages: traffic.pages
      },
      statusCounts,
      series,
      topProducts,
      // kept for older dashboards
      stats,
      totalUsers,
      totalRevenue
    });
  } catch (error) {
    console.error('getStats error:', error.stack || error.message);
    res.status(500).json({ message: 'Error fetching administration stats.' });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const [users, orderCounts] = await Promise.all([
      User.find({}, { displayName: 1, email: 1, picture: 1, isAdmin: 1, isVerified: 1, googleId: 1, createdAt: 1 })
        .sort({ createdAt: -1 }).limit(1000).lean(),
      Order.aggregate([{ $group: { _id: { $toLower: '$email' }, count: { $sum: 1 }, spent: { $sum: '$totalAmount' } } }])
    ]);
    const byEmail = Object.fromEntries(orderCounts.map(o => [o._id, o]));
    res.json(users.map(u => ({
      _id: u._id,
      displayName: u.displayName,
      email: u.email,
      picture: u.picture,
      isAdmin: u.isAdmin,
      isVerified: u.isVerified,
      provider: u.googleId ? 'Google' : 'Email',
      createdAt: u.createdAt,
      orders: byEmail[(u.email || '').toLowerCase()]?.count || 0,
      spent: byEmail[(u.email || '').toLowerCase()]?.spent || 0
    })));
  } catch (error) {
    console.error('getUsers error:', error.stack || error.message);
    res.status(500).json({ message: 'Error retrieving customers.' });
  }
};

const slugify = (s) => String(s || 'product').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product';

const productError = (res, error, fallback) => {
  if (error?.code === 11000) return res.status(409).json({ message: 'Another product already uses that web address.' });
  if (error?.name === 'ValidationError') return res.status(400).json({ message: Object.values(error.errors)[0]?.message || 'Check the values and try again.' });
  return res.status(500).json({ message: fallback });
};

// Admin sees every product, hidden ones included.
exports.getProducts = async (req, res) => {
  try {
    res.json(await Product.find().sort({ sortOrder: 1, createdAt: 1 }));
  } catch (error) {
    console.error('admin getProducts error:', error.message);
    res.status(500).json({ message: 'Could not load products.' });
  }
};

exports.updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    product.set(req.body);
    await product.save(); // runs validation and keeps price / stock fields in sync
    res.json(product);
  } catch (error) {
    console.error('updateProduct error:', error.message);
    productError(res, error, 'Could not update product.');
  }
};

exports.addProduct = async (req, res) => {
  try {
    const body = { status: 'coming_soon', ...req.body };
    let slug = body.slug || slugify(body.name);
    if (!body.slug) { let n = 2; const base = slug; while (await Product.exists({ slug })) slug = `${base}-${n++}`; }
    const last = await Product.findOne().sort({ sortOrder: -1 }).select('sortOrder');
    const product = await Product.create({ sortOrder: (last?.sortOrder || 0) + 1, ...body, slug });
    res.status(201).json(product);
  } catch (error) {
    console.error('addProduct error:', error.message);
    productError(res, error, 'Error adding product to catalogue.');
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    res.json({ message: 'Product successfully removed.' });
  } catch (error) {
    console.error('deleteProduct error:', error.message);
    res.status(500).json({ message: 'Error removing product.' });
  }
};

// Save the new display order: body = { ids: [productId, ...] }
exports.reorderProducts = async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => mongoose.isValidObjectId(id)).slice(0, 200) : [];
  if (!ids.length) return res.status(400).json({ message: 'No products to reorder.' });
  try {
    await Product.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { sortOrder: i + 1 } } } })));
    res.json({ ok: true });
  } catch (error) {
    console.error('reorderProducts error:', error.message);
    res.status(500).json({ message: 'Could not save the order.' });
  }
};

exports.listMedia = async (req, res) => {
  try {
    const items = await Media.find().select('-data').sort({ createdAt: -1 }).limit(200);
    res.json(items.map((m) => ({ id: m._id, url: `/api/media/${m._id}`, name: m.name, size: m.size, createdAt: m.createdAt })));
  } catch (error) {
    res.status(500).json({ message: 'Could not load images.' });
  }
};

// Image upload: body = { name, dataUrl } where dataUrl is a base64 webp/jpeg/png (resized in the browser).
exports.uploadMedia = async (req, res) => {
  const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.dataUrl || ''));
  if (!m) return res.status(400).json({ message: 'Upload a WebP, JPEG or PNG image.' });
  const data = Buffer.from(m[2], 'base64');
  const sig = data.subarray(0, 12).toString('hex');
  const ok = (m[1] === 'image/png' && sig.startsWith('89504e47'))
    || (m[1] === 'image/jpeg' && sig.startsWith('ffd8ff'))
    || (m[1] === 'image/webp' && sig.startsWith('52494646') && data.subarray(8, 12).toString() === 'WEBP');
  if (!ok) return res.status(400).json({ message: 'That file is not a valid image.' });
  if (data.length > 1.5 * 1024 * 1024) return res.status(413).json({ message: 'Image is too large (max 1.5 MB after resizing).' });
  try {
    const media = await Media.create({ name: String(req.body.name || '').slice(0, 120), contentType: m[1], size: data.length, data });
    res.status(201).json({ id: media._id, url: `/api/media/${media._id}`, size: data.length });
  } catch (error) {
    console.error('uploadMedia error:', error.message);
    res.status(500).json({ message: 'Could not save the image.' });
  }
};

exports.getOrders = async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error('getOrders error:', error.stack || error.message);
    res.status(500).json({ message: 'Error retrieving order records.' });
  }
};

exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    res.json(order);
  } catch (error) {
    console.error('updateOrderStatus error:', error.stack || error.message);
    res.status(500).json({ message: 'Error updating order status.' });
  }
};
