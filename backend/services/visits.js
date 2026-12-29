const crypto = require('crypto');
const Stat = require('../models/Stat');
const Product = require('../models/Product');
const RateLimit = require('../models/RateLimit');
const { getClientIp, hitWindow } = require('../middleware/rateLimiter');
const { JWT_SECRET } = require('../config/secrets');
const { dayKey } = require('../utils/day');

// Store visits, reported by the visitor's own browser (see VisitTracker in the storefront), so
// server calls, admins and most bots are not counted. Only daily totals are kept.
// visit    = opening the shop, or coming back after 30 minutes
// visitor  = one browser on one network, counted once a day
// pageView = every page opened
const VISIT_GAP_MS = 30 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_VIEWS = 120; // per address in 15 minutes; anything above is not a shopper

const BOT = /bot\b|bot[/;]|crawl|spider|slurp|headless|lighthouse|pagespeed|externalhit|^whatsapp|telegram|preview|monitor|uptime|scrap|curl|wget|python|axios|okhttp|java\/|go-http|^node|vercel/i;
const PAGES = { '/': 'home', '/login': 'login', '/my-orders': 'my-orders', '/shipping': 'shipping', '/returns': 'returns', '/terms': 'terms', '/privacy': 'privacy',
  '/about': 'about', '/contact': 'contact', '/bulk': 'bulk', '/guides': 'guides',
  // One line per guide in frontend/src/data/guides.jsx.
  '/guides/how-makhana-is-made': 'guide-made', '/guides/makhana-kaise-banta-hai': 'guide-made-hi', '/guides/how-to-roast-makhana': 'guide-roast',
  '/guides/makhana-sizes-suta': 'guide-sizes', '/guides/makhana-protein-per-100g': 'guide-protein',
  '/guides/makhana-for-vrat': 'guide-vrat', '/guides/makhana-kheer-recipe': 'guide-kheer', '/guides/makhana-price-per-kg': 'guide-price' };
const PAGE_NAMES = { home: 'Home', login: 'Sign in', 'my-orders': 'My orders', shipping: 'Shipping policy', returns: 'Returns policy', terms: 'Terms', privacy: 'Privacy policy',
  about: 'About us', contact: 'Contact', bulk: 'Bulk & gifting', guides: 'Guides', 'guide-made': 'Guide: how it is made', 'guide-made-hi': 'Guide: how it is made (Hindi)', 'guide-roast': 'Guide: roasting',
  'guide-sizes': 'Guide: sizes', 'guide-protein': 'Guide: protein',
  'guide-vrat': 'Guide: makhana for fasting', 'guide-kheer': 'Guide: kheer recipe', 'guide-price': 'Guide: price per kg' };
const SOURCES = [
  ['AI assistants', /chatgpt|openai|perplexity|gemini\.google|claude\.ai|copilot/],
  ['Google', /google|^gclid$/],
  ['Instagram', /instagram|^ig$/],
  ['Facebook', /facebook|^fb$|(^|\.)fb\.com/],
  ['WhatsApp', /whatsapp|^wa$|(^|\.)wa\.me/],
  ['YouTube', /youtube|youtu\.be|^yt$/],
  ['Bing', /bing/]
];

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

const sourceOf = (referrer, utm) => {
  let from = str(utm, 60).trim().toLowerCase();
  if (!from) {
    try { from = new URL(str(referrer, 500)).hostname.toLowerCase(); } catch { return 'Direct'; }
    if (/(^|\.)freshfromfarms\.shop$/.test(from)) return 'Direct';
  }
  return SOURCES.find(([, test]) => test.test(from))?.[0] || 'Other websites';
};

const deviceOf = (ua) => {
  if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) return 'Tablet';
  return /mobi|iphone|android/i.test(ua) ? 'Mobile' : 'Desktop';
};

// Only pages that exist are counted, so nobody can fill the database with made-up names.
const pageOf = async (path) => {
  if (typeof path !== 'string') return null;
  if (Object.hasOwn(PAGES, path)) return PAGES[path];
  const slug = /^\/product\/([a-z0-9-]{1,80})$/.exec(path)?.[1];
  return slug && (await Product.exists({ slug, visible: true })) ? `product:${slug}` : null;
};

// Marks a key as seen until `ms` from now. True when it was not already marked.
const firstSeen = async (key, ms, now) => {
  try {
    const before = await RateLimit.findOneAndUpdate(
      { _id: key },
      { $set: { expiresAt: new Date(now + ms) }, $setOnInsert: { count: 1 } },
      { upsert: true, returnDocument: 'before', lean: true }
    );
    return !before || before.expiresAt.getTime() <= now; // MongoDB can be a minute late in deleting it
  } catch (err) {
    if (err.code === 11000) return false; // the same visitor's other request got there first
    throw err;
  }
};

const recordView = async (req) => {
  const ua = str(req.headers['user-agent'], 400);
  if (!ua || BOT.test(ua) || req.user?.isAdmin) return;
  const page = await pageOf(req.body?.path);
  if (!page) return;

  const now = Date.now();
  const today = dayKey(now);
  // A scrambled id instead of the address itself; it is deleted within a day.
  const id = (what) => crypto.createHmac('sha256', JWT_SECRET).update(`visit|${what}`).digest('hex').slice(0, 32);
  const ip = getClientIp(req);
  const { count } = await hitWindow(`visitcap:${id(ip)}`, 15 * 60 * 1000, now);
  if (count > MAX_VIEWS) return;

  const who = id(`${ip}|${ua}`);
  const [newVisit, newVisitor] = await Promise.all([
    firstSeen(`visit:${who}`, VISIT_GAP_MS, now),
    firstSeen(`visitor:${who}:${today}`, DAY_MS, now)
  ]);
  const inc = { pageViews: 1, [`pages.${page}`]: 1 };
  if (newVisitor) inc.visitors = 1;
  if (newVisit) {
    inc.visits = 1;
    inc[`sources.${sourceOf(req.body.referrer, req.body.utm)}`] = 1;
    inc[`devices.${deviceOf(ua)}`] = 1;
  }
  await Stat.updateOne({ date: today }, { $inc: inc }, { upsert: true });
};

exports.trackVisit = async (req, res) => {
  // Previews share the live database, so only the live shop is counted.
  if (!process.env.VERCEL || process.env.VERCEL_ENV === 'production') {
    await recordView(req).catch((err) => console.error('[Visits] Not counted:', err.message));
  }
  res.sendStatus(204);
};

// Adds up the daily totals for the admin overview.
exports.summarize = async (stats) => {
  const sum = (field) => stats.reduce((n, s) => n + (s[field] || 0), 0);
  const top = (field, max) => {
    const totals = {};
    stats.forEach((s) => Object.entries(s[field] || {}).forEach(([k, n]) => { totals[k] = (totals[k] || 0) + n; }));
    return Object.entries(totals).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, max);
  };
  const pages = top('pages', 6);
  const slugs = pages.filter((p) => p.name.startsWith('product:')).map((p) => p.name.slice(8));
  const names = Object.fromEntries((await Product.find({ slug: { $in: slugs } }, { slug: 1, name: 1 }).lean()).map((p) => [p.slug, p.name]));
  return {
    visits: sum('visits'),
    visitors: sum('visitors'), // added per day: someone who comes on two days counts twice
    pageViews: sum('pageViews'),
    sources: top('sources', 8),
    devices: top('devices', 3),
    pages: pages.map((p) => ({ ...p, name: PAGE_NAMES[p.name] || names[p.name.slice(8)] || p.name.slice(8) }))
  };
};
