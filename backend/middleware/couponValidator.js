// Builds a clean coupon from known fields only. The form always sends every field;
// a request with only on/off switches changes just those.
const SWITCHES = ['active', 'showOnSite', 'firstOrderOnly', 'oncePerCustomer'];

const optionalWhole = (v, max) => {
  if (v === '' || v == null) return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};

function clean(body = {}, partial) {
  const err = (m) => ({ error: m });
  const out = {};
  for (const k of SWITCHES) {
    if (body[k] === undefined) continue;
    if (typeof body[k] !== 'boolean') return err(`${k} must be true or false.`);
    out[k] = body[k];
  }
  if (partial && Object.keys(body).every((k) => SWITCHES.includes(k))) {
    return Object.keys(out).length ? { value: out } : err('Nothing to update.');
  }

  const code = String(body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return err('Code must be 3 to 20 letters and numbers, with no spaces.');
  out.code = code;

  if (!['percent', 'flat'].includes(body.type)) return err('Choose a percentage or a fixed amount.');
  out.type = body.type;
  const value = optionalWhole(body.value, body.type === 'percent' ? 90 : 100000);
  if (!value) return err(body.type === 'percent' ? 'Discount must be a whole number from 1 to 90 percent.' : 'Enter the discount in whole rupees.');
  out.value = value;

  const minOrder = Number(body.minOrder) === 0 ? 0 : optionalWhole(body.minOrder, 1000000);
  if (minOrder === null) return err('Minimum order must be in whole rupees.');
  out.minOrder = minOrder || 0;

  const maxDiscount = body.type === 'percent' ? optionalWhole(body.maxDiscount, 100000) : undefined;
  if (maxDiscount === null) return err('Maximum discount must be in whole rupees.');
  out.maxDiscount = maxDiscount;

  const usageLimit = optionalWhole(body.usageLimit, 1000000);
  if (usageLimit === null) return err('Total uses must be a whole number.');
  out.usageLimit = usageLimit;

  if (body.expiresAt) {
    // A date from the form is valid until the end of that day in India.
    const day = String(body.expiresAt).slice(0, 10);
    const end = new Date(`${day}T23:59:59.999+05:30`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(end.getTime())) return err('Choose a valid last day.');
    out.expiresAt = end;
  } else {
    out.expiresAt = undefined;
  }
  return { value: out };
}

const make = (partial) => (req, res, next) => {
  const { error, value } = clean(req.body, partial);
  if (error) return res.status(400).json({ message: error });
  req.body = value;
  next();
};

module.exports = { validateCreateCoupon: make(false), validateUpdateCoupon: make(true) };
