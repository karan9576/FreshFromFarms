const Product = require('../models/Product');

// Shared rules for creating and editing products. Builds a clean object from
// known fields only; on create, required fields must be present.
const URL_OR_PATH = /^(https:\/\/[^\s<>"']+|\/(?!\/)[a-zA-Z0-9_.\/-]+)$/i;
const HEX = /^#[0-9a-f]{6}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WEIGHT = /^\d+(\.\d+)?\s?(g|kg)$/i;

const text = (v, min, max) => (typeof v === 'string' && v.trim().length >= min && v.trim().length <= max ? v.replace(/<[^>]*>?/g, '').trim() : null);

function clean(body = {}, partial) {
  const out = {};
  const has = (k) => body[k] !== undefined;
  const err = (m) => ({ error: m });

  if (has('name') || !partial) {
    const v = text(body.name, 2, 100); if (v === null) return err('Name must be 2 to 100 characters.'); out.name = v;
  }
  if (has('slug') && body.slug !== '') {
    const v = String(body.slug).trim().toLowerCase();
    if (!SLUG.test(v) || v.length > 80) return err('Web address can use lowercase letters, numbers and dashes only.');
    out.slug = v;
  }
  if (has('flavour') || !partial) {
    if (!Product.FLAVOURS.includes(body.flavour)) return err(`Flavour must be one of: ${Product.FLAVOURS.join(', ')}.`);
    out.flavour = body.flavour;
  }
  if (has('description') || !partial) {
    const v = text(body.description, 5, 400); if (v === null) return err('Short description must be 5 to 400 characters.'); out.description = v;
  }
  for (const [k, max] of [['tagline', 40], ['details', 3000], ['highlights', 300]]) {
    if (has(k)) { const v = text(body[k] ?? '', 0, max); if (v === null) return err(`${k} is too long (max ${max}).`); out[k] = v; }
  }
  if (has('variants') || (!partial && !has('price'))) {
    const vs = body.variants;
    if (!Array.isArray(vs) || vs.length < 1 || vs.length > 8) return err('Add between 1 and 8 pack sizes.');
    const seen = new Set();
    out.variants = [];
    for (const v of vs) {
      const weight = String(v?.weight || '').trim().replace(/\s+/g, '');
      const price = Number(v?.price);
      const mrp = v?.mrp === '' || v?.mrp == null ? undefined : Number(v.mrp);
      if (!WEIGHT.test(weight)) return err(`Pack size "${weight || '?'}" should look like 100g or 1kg.`);
      if (seen.has(weight.toLowerCase())) return err(`Pack size ${weight} is listed twice.`);
      if (!Number.isFinite(price) || price < 1 || price > 100000) return err(`Enter a price for ${weight}.`);
      if (mrp !== undefined && (!Number.isFinite(mrp) || mrp < price)) return err(`MRP for ${weight} must be at least the price.`);
      seen.add(weight.toLowerCase());
      out.variants.push({ weight, price: Math.round(price), ...(mrp !== undefined ? { mrp: Math.round(mrp) } : {}) });
    }
  }
  if (has('price') && !out.variants) {
    const p = Number(body.price); if (!Number.isFinite(p) || p < 1 || p > 100000) return err('Price must be a positive number.'); out.price = p;
  }
  if (has('defaultWeight')) out.defaultWeight = String(body.defaultWeight || '').replace(/\s+/g, '');
  for (const k of ['imageUrl', 'backImageUrl']) {
    if (has(k)) {
      const v = String(body[k] || '').trim();
      if (v && !URL_OR_PATH.test(v)) return err('Images must be an https:// link or a site path like /packs/raw.webp.');
      out[k] = v;
    }
  }
  for (const k of ['tint', 'accent']) {
    if (has(k)) { if (!HEX.test(body[k])) return err('Colours must look like #1d7a3e.'); out[k] = body[k].toLowerCase(); }
  }
  if (has('status')) { if (!Product.STATUSES.includes(body.status)) return err('Unknown availability.'); out.status = body.status; }
  if (has('inStock') && !has('status')) { if (typeof body.inStock !== 'boolean') return err('inStock must be true or false.'); out.status = body.inStock ? 'available' : 'out_of_stock'; }
  if (has('visible')) { if (typeof body.visible !== 'boolean') return err('visible must be true or false.'); out.visible = body.visible; }
  if (has('sortOrder')) { const n = Number(body.sortOrder); if (!Number.isInteger(n) || n < 0 || n > 9999) return err('Order must be a whole number.'); out.sortOrder = n; }
  if (has('rating')) { const n = body.rating === '' || body.rating == null ? undefined : Number(body.rating); if (n !== undefined && !(n >= 0 && n <= 5)) return err('Rating must be 0 to 5.'); out.rating = n; }
  if (has('reviewsCount')) { const n = body.reviewsCount === '' || body.reviewsCount == null ? undefined : Number(body.reviewsCount); if (n !== undefined && !(Number.isInteger(n) && n >= 0)) return err('Review count must be a whole number.'); out.reviewsCount = n; }
  if (has('links')) {
    out.links = {};
    for (const k of ['amazon', 'flipkart', 'blinkit', 'flipkartMinutes']) {
      const v = String(body.links?.[k] || '').trim();
      if (v && !/^https:\/\/\S+$/i.test(v)) return err(`The ${k} link must start with https://`);
      out.links[k] = v;
    }
  }
  if (partial && Object.keys(out).length === 0) return err('Nothing to update.');
  return { value: out };
}

const make = (partial) => (req, res, next) => {
  const { error, value } = clean(req.body, partial);
  if (error) return res.status(400).json({ message: error });
  req.body = value;
  next();
};

module.exports = { validateCreateProduct: make(false), validateUpdateProduct: make(true) };
