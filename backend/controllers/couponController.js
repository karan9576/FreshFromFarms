const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const { amountOff, couponLabel, getSiteOffer, isExpired } = require('../services/pricing');

const usageByCode = async (match = {}) => {
  const rows = await Order.aggregate([
    { $match: { couponCode: { $exists: true, $nin: [null, ''] }, status: { $ne: 'Cancelled' }, ...match } },
    { $group: { _id: '$couponCode', used: { $sum: 1 }, discountGiven: { $sum: '$discount' } } }
  ]);
  return Object.fromEntries(rows.map((r) => [r._id, r]));
};

const present = (doc, usage) => {
  const c = doc.toObject ? doc.toObject() : doc;
  const u = usage[c.code] || {};
  const used = u.used || 0;
  return {
    ...c,
    label: couponLabel(c),
    used,
    discountGiven: u.discountGiven || 0,
    state: !c.active ? 'off' : isExpired(c) ? 'expired' : c.usageLimit && used >= c.usageLimit ? 'used_up' : 'live'
  };
};

const fail = (res, error, fallback) => {
  if (error?.code === 11000) return res.status(409).json({ message: 'A coupon with this code already exists.' });
  if (error?.name === 'ValidationError') return res.status(400).json({ message: Object.values(error.errors)[0]?.message || 'Check the values and try again.' });
  console.error(fallback, error.message);
  return res.status(500).json({ message: fallback });
};

exports.listCoupons = async (req, res) => {
  try {
    const [coupons, usage] = await Promise.all([Coupon.find().sort({ createdAt: -1 }).lean(), usageByCode()]);
    res.json(coupons.map((c) => present(c, usage)));
  } catch (error) {
    fail(res, error, 'Could not load coupons.');
  }
};

exports.createCoupon = async (req, res) => {
  try {
    if (await Coupon.exists({ code: req.body.code })) return res.status(409).json({ message: 'A coupon with this code already exists.' });
    const coupon = await Coupon.create(req.body);
    res.status(201).json(present(coupon, await usageByCode({ couponCode: coupon.code })));
  } catch (error) {
    fail(res, error, 'Could not create the coupon.');
  }
};

exports.updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    if (req.body.code && req.body.code !== coupon.code && await Coupon.exists({ code: req.body.code })) {
      return res.status(409).json({ message: 'A coupon with this code already exists.' });
    }
    coupon.set(req.body);
    await coupon.save();
    res.json(present(coupon, await usageByCode({ couponCode: coupon.code })));
  } catch (error) {
    fail(res, error, 'Could not update the coupon.');
  }
};

exports.deleteCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    res.json({ message: 'Coupon deleted.' });
  } catch (error) {
    fail(res, error, 'Could not delete the coupon.');
  }
};

// Public: the offer announced on the website, or null.
exports.getOffer = async (req, res) => {
  const c = await getSiteOffer();
  res.set('Cache-Control', 'public, max-age=30');
  res.json({ offer: c ? { code: c.code, short: amountOff(c), label: couponLabel(c) } : null });
};
