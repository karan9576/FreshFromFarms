const Order = require('../models/Order');

// Makes razorpayOrderId unique on an existing orders collection. Older versions of
// the site created a plain (non-unique) index with the same name, which MongoDB will
// not upgrade by itself. It is only switched over when no duplicates exist, so no
// order is ever touched; otherwise the duplicates are logged for the admin to review.
module.exports = async function ensureOrderIndex() {
  try {
    const coll = Order.collection;
    const indexes = await coll.indexes().catch(() => []);
    const current = indexes.find((i) => i.key && i.key.razorpayOrderId === 1 && Object.keys(i.key).length === 1);
    if (current && current.unique) return;

    const dupes = await coll.aggregate([
      { $group: { _id: '$razorpayOrderId', n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
      { $limit: 20 }
    ]).toArray();
    if (dupes.length) {
      console.error('[Orders] Not making razorpayOrderId unique: duplicate orders exist for', dupes.map((d) => d._id).join(', '));
      return;
    }

    if (current) await coll.dropIndex(current.name);
    await coll.createIndex({ razorpayOrderId: 1 }, { unique: true, name: 'razorpayOrderId_1' });
    console.log('[Orders] razorpayOrderId is now unique');
  } catch (err) {
    // Another server instance may have done the same switch at the same moment
    const after = await Order.collection.indexes().catch(() => []);
    if (after.some((i) => i.key && i.key.razorpayOrderId === 1 && i.unique)) return;
    console.error('[Orders] Could not ensure unique razorpayOrderId index:', err.message);
  }
};
