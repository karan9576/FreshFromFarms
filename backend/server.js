require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const passport = require('passport');
const connectDB = require('./config/db');

const { JWT_SECRET } = require('./config/secrets');

// Connect to Database (requests also wait for it, see ensureDB below)
connectDB().then((ok) => {
  if (!ok) return;
  (async () => { // TEMPORARY, read only: totals before the clean-up rule is switched on
    const db = require('mongoose').connection.db;
    const c = db.collection('ratelimits');
    const now = new Date();
    const names = (n) => db.collection(n).indexes().then((x) => x.map((k) => k.name + (k.expireAfterSeconds === undefined ? '' : ':ttl')).join(','), (e) => e.codeName);
    const kinds = await c.aggregate([{ $group: { _id: { $first: { $split: ['$_id', ':'] } }, total: { $sum: 1 }, expired: { $sum: { $cond: [{ $lt: ['$expiresAt', now] }, 1, 0] } }, notDate: { $sum: { $cond: [{ $eq: [{ $type: '$expiresAt' }, 'date'] }, 0, 1] } }, oldest: { $min: '$expiresAt' } } }]).toArray();
    console.log('[cleanup-check]', JSON.stringify({ kinds, ratelimits: await names('ratelimits'), checkouts: await names('checkouts'), couponholds: await names('couponholds'), coupons: await names('coupons'), ttsusages: await names('ttsusages') }));
  })().catch((e) => console.error('[cleanup-check] failed', e.codeName || e.name));
  require('./data/ensureCatalog')();
  // One-time database change: only the production backend (Render, or Vercel production)
  // runs it, never a preview deployment, because previews share the production database.
  if (!process.env.VERCEL || process.env.VERCEL_ENV === 'production') {
    require('./data/ensureOrderIndex')();
    // Automatic clean-up of old checkouts (they hold delivery addresses) and coupon reservations.
    // Models that load before the connection is open do not get their indexes by themselves.
    for (const model of [require('./models/Checkout'), require('./models/CouponHold')]) {
      model.createIndexes().catch((err) => console.error(`[${model.modelName}] Could not create indexes:`, err.message));
    }
  }
});

const app = express();
app.disable('x-powered-by');

// Basic security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Passport config
require('./config/passport')(passport);

// Razorpay's payment notice. It comes before the JSON parser because its signature covers the
// raw body.
const payment = require('./controllers/paymentController');
app.post('/api/payment/webhook', express.raw({ type: () => true, limit: '1mb' }), payment.checkWebhookSignature, connectDB.ensureDB, payment.razorpayWebhook);

// Middleware
// Image uploads from the admin panel carry a resized image, so they get a larger limit.
app.use('/api/admin/media', express.json({ limit: '2mb' }));
// Voice call speech turns (WAV audio, up to about 20 s) need a larger limit.
app.use('/api/auth/stt', express.json({ limit: '1500kb' }));
app.use(express.json({ limit: '100kb' }));
const allowedOrigins = [
  'https://freshfromfarms.shop',
  'https://www.freshfromfarms.shop',
  'https://fresh-from-farms-red.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000'
];

app.use(cors({
  origin: function (origin, callback) {
    // Only our own sites (and this project's Vercel previews) may make credentialed requests
    const isProjectPreview = /^https:\/\/fresh-from-farms-[a-z0-9-]+-karanislive\.vercel\.app$/.test(origin || '');
    if (!origin || allowedOrigins.includes(origin) || isProjectPreview) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 7200 // browsers ask permission once in two hours, not before every request
}));

// Every API request waits for the database connection before any step that reads it
// (JWT user lookup, routes) - matters right after a cold start.
app.use('/api', connectDB.ensureDB);

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // Trust first proxy (Render / Vercel)
}

// Login is stateless: Google sign-in and email login both hand the browser a JWT,
// which it sends as "Authorization: Bearer". No server-side session store is needed,
// so every server instance can answer every request.
app.use(passport.initialize());

// JWT verification middleware for cross-domain mobile API requests
app.use(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, JWT_SECRET);
      const User = require('./models/User');
      const user = await User.findById(decoded.id);
      if (user) {
        req.user = user;
      }
    } catch (err) {
      console.warn('[Auth] JWT token invalid or expired:', err.message);
    }
  }
  next();
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/product'));
app.post('/api/reviews', require('./middleware/rateLimiter').publicRateLimiter, require('./controllers/reviewController').createReview);
app.use('/api/coupons', require('./routes/coupon'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/media', require('./routes/media'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/payment', require('./routes/payment'));
app.post('/api/visit', require('./services/visits').trackVisit);

app.get('/', (req, res) => {
  res.send('FreshFromFarms API is running');
});

// Unknown API paths answer in JSON like the rest of the API
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Not found' });
});

// Global Error Masking Middleware — Prevents stack traces, internal paths, and DB errors from reaching HTTP clients
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR HANDLER]', err.stack || err);
  
  // Return generic error message to HTTP clients
  res.status(err.status || 500).json({
    message: 'An unexpected internal server error occurred. Please try again later.'
  });
});

// On Vercel the platform serves the exported app; elsewhere (Render, local) we listen.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;
