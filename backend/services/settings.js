const Setting = require('../models/Setting');

// Used until an admin saves a number.
const DEFAULT_MIN_ORDER_PACKS = 4;
const MAX_MIN_ORDER_PACKS = 100; // the most packs one cart line can hold

// The smallest order the website accepts, counted in packs of any size or product. 1 = no minimum.
const getMinOrderPacks = async () => {
  const saved = await Setting.findById('shop').lean();
  return saved?.minOrderPacks || DEFAULT_MIN_ORDER_PACKS;
};

const saveMinOrderPacks = async (minOrderPacks) => {
  const saved = await Setting.findByIdAndUpdate('shop', { $set: { minOrderPacks } }, { upsert: true, returnDocument: 'after', runValidators: true }).lean();
  return saved.minOrderPacks;
};

module.exports = { MAX_MIN_ORDER_PACKS, getMinOrderPacks, saveMinOrderPacks };
