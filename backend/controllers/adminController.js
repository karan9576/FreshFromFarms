const Stat = require('../models/Stat');
const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');

const OPEN_STATUSES = ['Paid', 'Pending (COD)', 'Pending', 'Processing', 'Packed', 'Shipped', 'Out for Delivery'];
const dayKey = (d) => new Date(d).toISOString().split('T')[0];

exports.getStats = async (req, res, next) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));

    const [stats, totalUsers, newUsers, orders] = await Promise.all([
      Stat.find({ date: { $gte: dayKey(since) } }).sort({ date: 1 }),
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: since } }),
      Order.find({}, { items: 1, totalAmount: 1, status: 1, createdAt: 1 }).lean()
    ]);

    const counted = orders.filter(o => o.status !== 'Cancelled');
    const totalRevenue = counted.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    const statusCounts = {};
    orders.forEach(o => { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });

    // One row per day for the selected range, zero-filled
    const series = [];
    const byDay = {};
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      const key = dayKey(d);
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
        rangeVisits: series.reduce((s, d) => s + d.visits, 0)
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

exports.updateProduct = async (req, res) => {
  try {
    const allowed = ['name', 'price', 'description', 'flavour', 'imageUrl', 'inStock'];
    const update = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) update[k] = req.body[k]; });
    const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    res.json(product);
  } catch (error) {
    console.error('updateProduct error:', error.stack || error.message);
    res.status(400).json({ message: 'Could not update product. Check the values and try again.' });
  }
};

exports.addProduct = async (req, res, next) => {
  try {
    const newProduct = await Product.create(req.body);
    res.status(201).json(newProduct);
  } catch (error) {
    console.error('addProduct error:', error.stack || error.message);
    res.status(500).json({ message: 'Error adding product to catalogue.' });
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    res.json({ message: 'Product successfully removed.' });
  } catch (error) {
    console.error('deleteProduct error:', error.stack || error.message);
    res.status(500).json({ message: 'Error removing product.' });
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
