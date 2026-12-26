const net = require('net');
const RateLimit = require('../models/RateLimit');

// The client address as reported by the hosting proxy (Render / Vercel). In production
// server.js sets 'trust proxy', so req.ip is the address the proxy saw, not a value the
// visitor typed into X-Forwarded-For. Anything that isn't a plain IP is not used as a key.
const getClientIp = (req) => {
  let ip = String(req.ip || req.socket?.remoteAddress || '').trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return net.isIP(ip) ? ip : 'unknown';
};

// Helper to parse env configs dynamically with fallbacks
const getConfig = () => ({
  authWindowMs: parseInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS, 10) || 15 * 60 * 1000,
  authMaxIp: parseInt(process.env.RATE_LIMIT_AUTH_MAX_IP, 10) || 10,
  authMaxAccount: parseInt(process.env.RATE_LIMIT_AUTH_MAX_ACCOUNT, 10) || 5,
  authBackoffBaseSec: parseInt(process.env.RATE_LIMIT_AUTH_BACKOFF_BASE_SEC, 10) || 5,
  authBackoffMaxSec: parseInt(process.env.RATE_LIMIT_AUTH_BACKOFF_MAX_SEC, 10) || 900,

  publicWindowMs: parseInt(process.env.RATE_LIMIT_PUBLIC_WINDOW_MS, 10) || 15 * 60 * 1000,
  publicMax: parseInt(process.env.RATE_LIMIT_PUBLIC_MAX, 10) || 100,

  authedWindowMs: parseInt(process.env.RATE_LIMIT_AUTHED_WINDOW_MS, 10) || 15 * 60 * 1000,
  authedMax: parseInt(process.env.RATE_LIMIT_AUTHED_MAX, 10) || 300,
});

// Counters live in MongoDB so every server instance shares them. If the database
// call fails, the request is let through (a limiter outage must not take the shop down).
const failOpen = (label, next) => (err) => {
  console.error(`[RateLimit] ${label} store error, allowing request:`, err.message);
  next();
};

/**
 * Fixed-window counter shared by all instances: one record per key per window.
 * Returns the count after this request.
 */
const hitWindow = async (key, windowMs, now) => {
  const windowIndex = Math.floor(now / windowMs);
  const windowEnd = (windowIndex + 1) * windowMs;
  const doc = await RateLimit.findOneAndUpdate(
    { _id: `${key}:${windowIndex}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowEnd) } },
    { upsert: true, returnDocument: 'after', lean: true }
  );
  return { count: doc.count, resetAt: windowEnd };
};

/**
 * 1. Authentication Rate Limiter with Per-IP + Per-Account tracking & Exponential Backoff
 */
const authRateLimiter = (req, res, next) => {
  const config = getConfig();
  const now = Date.now();
  const ip = getClientIp(req);
  const accountEmail = req.body?.email || req.body?.userEmail || null;
  const normalizedAccount = accountEmail ? String(accountEmail).toLowerCase().trim().slice(0, 254) : null;

  const ipKey = `authip:${ip}`;
  const accountKey = normalizedAccount ? `authacct:${normalizedAccount}` : null;

  const keepMs = Math.max(config.authWindowMs, config.authBackoffMaxSec * 1000);

  // Count this attempt atomically (simultaneous attempts are all counted) and get back
  // the count and time of the previous attempt. A record older than the window restarts at 1.
  const hit = (key) => RateLimit.findOneAndUpdate(
    { _id: key },
    [{
      $set: {
        prevLast: '$lastAttempt',
        count: {
          $cond: [
            { $gt: [{ $ifNull: ['$lastAttempt', new Date(0)] }, new Date(now - config.authWindowMs)] },
            { $add: [{ $ifNull: ['$count', 0] }, 1] },
            1
          ]
        },
        lastAttempt: new Date(now),
        expiresAt: new Date(now + keepMs)
      }
    }],
    { upsert: true, returnDocument: 'after', lean: true, updatePipeline: true }
  );

  // A refused attempt is not counted (as before): take it back off the count, and put
  // the previous time back unless a newer attempt has already moved it on.
  const undo = (key, doc) => RateLimit.updateOne(
    { _id: key },
    [{
      $set: {
        count: { $max: [{ $subtract: ['$count', 1] }, 0] },
        lastAttempt: { $cond: [{ $eq: ['$lastAttempt', new Date(now)] }, { $ifNull: [doc.prevLast, '$lastAttempt'] }, '$lastAttempt'] }
      }
    }],
    { updatePipeline: true }
  ).catch(() => {});

  (async () => {
    const [ipDoc, accountDoc] = await Promise.all([hit(ipKey), accountKey ? hit(accountKey) : null]);

    // Attempts made before this one (inside the window)
    const before = (doc) => (doc.count > 1 ? { count: doc.count - 1, last: new Date(doc.prevLast).getTime() } : { count: 0, last: 0 });
    const ipPrev = before(ipDoc);
    const accountPrev = accountDoc ? before(accountDoc) : { count: 0, last: 0 };

    // Calculate excesses beyond threshold
    const ipExcess = Math.max(0, ipPrev.count - config.authMaxIp + 1);
    const accountExcess = accountDoc ? Math.max(0, accountPrev.count - config.authMaxAccount + 1) : 0;
    const maxExcess = Math.max(ipExcess, accountExcess);

    // If excess attempts occurred, enforce exponential backoff delay
    if (maxExcess > 0) {
      const delaySec = Math.min(
        config.authBackoffMaxSec,
        Math.round(config.authBackoffBaseSec * Math.pow(2, maxExcess - 1))
      );
      const lastAttempt = Math.max(ipPrev.last, accountPrev.last);
      const remainingWaitSec = delaySec - Math.floor((now - lastAttempt) / 1000);

      if (remainingWaitSec > 0) {
        await Promise.all([undo(ipKey, ipDoc), accountDoc ? undo(accountKey, accountDoc) : null]);
        res.setHeader('Retry-After', remainingWaitSec);
        res.setHeader('X-RateLimit-Limit-IP', config.authMaxIp);
        res.setHeader('X-RateLimit-Limit-Account', config.authMaxAccount);
        return res.status(429).json({
          message: `Too many authentication attempts. Please try again in ${remainingWaitSec} second${remainingWaitSec > 1 ? 's' : ''}.`,
          retryAfter: remainingWaitSec
        });
      }
    }

    next();
  })().catch(failOpen('auth', next));
};

/**
 * Helper function to reset authentication attempt counts on success
 */
const resetAuthAttempt = (req, email) => {
  const keys = [`authip:${getClientIp(req)}`];
  const accountEmail = email || req.body?.email || req.body?.userEmail;
  if (accountEmail) {
    keys.push(`authacct:${String(accountEmail).toLowerCase().trim().slice(0, 254)}`);
  }
  return RateLimit.deleteMany({ _id: { $in: keys } })
    .catch((err) => console.error('[RateLimit] reset error:', err.message));
};

/**
 * 2. Public Endpoints Rate Limiter (fixed window per IP)
 */
const publicRateLimiter = (req, res, next) => {
  const config = getConfig();
  const now = Date.now();
  const ip = getClientIp(req);

  hitWindow(`pub:${ip}`, config.publicWindowMs, now).then(({ count, resetAt }) => {
    res.setHeader('X-RateLimit-Limit', config.publicMax);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, config.publicMax - count));

    if (count > config.publicMax) {
      const resetTimeSec = Math.ceil((resetAt - now) / 1000);
      res.setHeader('Retry-After', resetTimeSec);
      return res.status(429).json({
        message: 'Too many requests on public endpoints. Please slow down and try again shortly.',
        retryAfter: resetTimeSec
      });
    }
    next();
  }, failOpen('public', next));
};

/**
 * 3. Authenticated Actions Rate Limiter (looser fixed window per User ID or IP)
 */
const userLimiter = (bucket) => (req, res, next) => {
  const config = getConfig();
  const now = Date.now();
  const key = req.user?._id ? `user:${req.user._id}` : `ip:${getClientIp(req)}`;

  hitWindow(`${bucket}:${key}`, config.authedWindowMs, now).then(({ count, resetAt }) => {
    res.setHeader('X-RateLimit-Limit', config.authedMax);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, config.authedMax - count));

    if (count > config.authedMax) {
      const resetTimeSec = Math.ceil((resetAt - now) / 1000);
      res.setHeader('Retry-After', resetTimeSec);
      return res.status(429).json({
        message: 'Rate limit exceeded for user actions. Please try again shortly.',
        retryAfter: resetTimeSec
      });
    }
    next();
  }, failOpen(bucket, next));
};
const authedRateLimiter = userLimiter('authed');
// The cart asks for a price on every change. Counted apart, so it can never use up
// the requests needed to pay and to confirm a payment.
const quoteRateLimiter = userLimiter('quote');

/**
 * Returns true the first time an IP is seen in the current hour, across all instances.
 */
const isNewVisit = async (req) => {
  const hourMs = 60 * 60 * 1000;
  const now = Date.now();
  const hour = Math.floor(now / hourMs);
  try {
    const result = await RateLimit.updateOne(
      { _id: `visit:${getClientIp(req)}:${hour}` },
      { $setOnInsert: { count: 1, expiresAt: new Date((hour + 1) * hourMs) } },
      { upsert: true }
    );
    return result.upsertedCount === 1;
  } catch (err) {
    // A simultaneous first visit from the same IP loses the race (duplicate key): not new.
    if (err.code !== 11000) console.error('[Visits] dedupe error:', err.message);
    return false;
  }
};

module.exports = {
  authRateLimiter,
  publicRateLimiter,
  authedRateLimiter,
  quoteRateLimiter,
  resetAuthAttempt,
  getClientIp,
  isNewVisit
};
