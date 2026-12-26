const RateLimit = require('../models/RateLimit');

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || '127.0.0.1';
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

  const fresh = (doc) => (doc && now - new Date(doc.lastAttempt).getTime() <= config.authWindowMs
    ? doc : { count: 0, lastAttempt: new Date(now) });

  (async () => {
    const [ipDoc, accountDoc] = await Promise.all([
      RateLimit.findById(ipKey).lean(),
      accountKey ? RateLimit.findById(accountKey).lean() : null
    ]);
    const ipRecord = fresh(ipDoc);
    const accountRecord = accountKey ? fresh(accountDoc) : null;

    // Calculate excesses beyond threshold
    const ipExcess = Math.max(0, ipRecord.count - config.authMaxIp + 1);
    const accountExcess = accountRecord ? Math.max(0, accountRecord.count - config.authMaxAccount + 1) : 0;
    const maxExcess = Math.max(ipExcess, accountExcess);

    // If excess attempts occurred, enforce exponential backoff delay
    if (maxExcess > 0) {
      const delaySec = Math.min(
        config.authBackoffMaxSec,
        Math.round(config.authBackoffBaseSec * Math.pow(2, maxExcess - 1))
      );
      const lastAttempt = Math.max(
        new Date(ipRecord.lastAttempt).getTime(),
        accountRecord ? new Date(accountRecord.lastAttempt).getTime() : 0
      );
      const remainingWaitSec = delaySec - Math.floor((now - lastAttempt) / 1000);

      if (remainingWaitSec > 0) {
        res.setHeader('Retry-After', remainingWaitSec);
        res.setHeader('X-RateLimit-Limit-IP', config.authMaxIp);
        res.setHeader('X-RateLimit-Limit-Account', config.authMaxAccount);
        return res.status(429).json({
          message: `Too many authentication attempts. Please try again in ${remainingWaitSec} second${remainingWaitSec > 1 ? 's' : ''}.`,
          retryAfter: remainingWaitSec
        });
      }
    }

    // Record this attempt (a record older than the window starts again from 1)
    const record = (key, current) => RateLimit.updateOne(
      { _id: key },
      {
        $set: {
          count: current.count + 1,
          lastAttempt: new Date(now),
          expiresAt: new Date(now + Math.max(config.authWindowMs, config.authBackoffMaxSec * 1000))
        }
      },
      { upsert: true }
    );
    await Promise.all([
      record(ipKey, ipRecord),
      accountKey ? record(accountKey, accountRecord) : null
    ]);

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
const authedRateLimiter = (req, res, next) => {
  const config = getConfig();
  const now = Date.now();
  const key = req.user?._id ? `user:${req.user._id}` : `ip:${getClientIp(req)}`;

  hitWindow(`authed:${key}`, config.authedWindowMs, now).then(({ count, resetAt }) => {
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
  }, failOpen('authed', next));
};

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
  resetAuthAttempt,
  getClientIp,
  isNewVisit
};
