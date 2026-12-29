const mongoose = require('mongoose');
const Product = require('../models/Product');
const defaults = require('./defaultProducts');

const slugify = (s) => String(s || 'product').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product';

// Old launch wording that is not true of the product (no organic certificate, no own farms, no
// calcium or glycemic claim on the pack). Each line is replaced only while it is exactly this text.
const OLD_RAW_TEXT = {
  tagline: 'Our first harvest',
  description: 'Premium, unprocessed organic fox nuts straight from our water farms.',
  highlights: 'High protein, rich in calcium, low glycemic index',
};

// Runs at startup. Apart from the old wording above and typed-in ratings, never overwrites a product the admin already manages (one with a slug).
// 1. Old products without a slug are upgraded to the matching launch product (new images, pack sizes).
// 2. Launch products that are missing are created.
// 3. Any other old product gets a slug and is hidden, so the shop shows no duplicates; the admin can show it again.
module.exports = async function ensureCatalog() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const raw = defaults.find((d) => d.slug === 'raw-makhana');
    for (const [field, old] of Object.entries(OLD_RAW_TEXT)) {
      const { modifiedCount } = await Product.updateOne({ slug: raw.slug, [field]: old }, { $set: { [field]: raw[field] } });
      if (modifiedCount) console.log(`[catalog] corrected the ${field} of ${raw.slug}`);
    }
    // Ratings typed in at launch, before there was a way to review. Real ones are worked out from the
    // reviews collection. (.collection: these fields are no longer in the Product model.)
    const { modifiedCount: typed } = await Product.collection.updateMany({ $or: [{ rating: { $exists: true } }, { reviewsCount: { $exists: true } }] }, { $unset: { rating: '', reviewsCount: '' } });
    if (typed) console.log(`[catalog] removed typed-in ratings from ${typed} products`);
    const legacy = await Product.find({ $or: [{ slug: { $exists: false } }, { slug: null }, { slug: '' }] });
    const used = new Set();
    for (const def of defaults) {
      if (await Product.exists({ slug: def.slug })) continue;
      const old = legacy.find((p) => p.flavour === def.flavour && !used.has(String(p._id)));
      if (old) {
        used.add(String(old._id));
        old.set({ ...def, status: 'coming_soon', visible: true });
        await old.save();
        console.log(`[catalog] upgraded old product to ${def.slug}`);
      } else {
        await Product.create({ ...def, status: 'coming_soon', visible: true });
        console.log(`[catalog] created ${def.slug}`);
      }
    }
    for (const p of legacy) {
      if (used.has(String(p._id))) continue;
      let slug = slugify(p.name);
      while (await Product.exists({ slug })) slug = `${slugify(p.name)}-${Math.random().toString(36).slice(2, 6)}`;
      p.set({ slug, visible: false, status: p.status || 'coming_soon' });
      if (!p.imageUrl || /^\/(raw|salted|periperi|cheese|mint|makhana)\.png$/.test(p.imageUrl)) {
        p.imageUrl = (defaults.find((d) => d.flavour === p.flavour) || defaults[0]).imageUrl;
      }
      await p.save();
      console.log(`[catalog] hid duplicate old product "${p.name}" as ${slug}`);
    }
  } catch (err) {
    console.error('[catalog] could not prepare products:', err.message);
  }
};
