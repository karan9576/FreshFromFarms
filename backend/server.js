require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const connectDB = require('./config/db');
const Stat = require('./models/Stat');

const { JWT_SECRET, SESSION_SECRET } = require('./config/secrets');

// Connect to Database (requests also wait for it, see ensureDB below)
connectDB().then((ok) => ok && require('./data/ensureCatalog')());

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
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Every API request waits for the database connection before any step that reads it
// (login session, JWT user lookup, visit stats, routes) - matters right after a cold start.
app.use('/api', connectDB.ensureDB);

// Express session
const sessionConfig = {
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
};

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // Trust first proxy (Render / Vercel)
  sessionConfig.cookie.secure = true;
  sessionConfig.cookie.sameSite = 'none';
}

app.use(session(sessionConfig));

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// JWT verification middleware for cross-domain mobile API requests
app.use(async (req, res, next) => {
  if (req.user) return next(); // Already authenticated via session cookie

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

// Throttling unique IP visits within a 1-hour window to keep hits accurate
const recentVisitors = new Map();

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [ip, time] of recentVisitors.entries()) {
    if (now - time > 1000 * 60 * 60) {
      recentVisitors.delete(ip);
    }
  }
}, 1000 * 60 * 15).unref();


// Stat tracking middleware (Visits)
app.use(async (req, res, next) => {
  if (req.path.startsWith('/api') && !req.path.startsWith('/api/admin')) {
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
    const now = Date.now();
    const lastVisit = recentVisitors.get(clientIp);

    if (!lastVisit || (now - lastVisit > 1000 * 60 * 60)) {
      recentVisitors.set(clientIp, now);
      try {
        const today = new Date().toISOString().split('T')[0];
        await Stat.findOneAndUpdate(
          { date: today },
          { $inc: { visits: 1 } },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );
      } catch (error) {
        console.error('Stat tracking error:', error.message);
      }
    }
  }
  next();
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/product'));
app.use('/api/media', require('./routes/media'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/payment', require('./routes/payment'));

app.get('/', (req, res) => {
  res.send('FreshFromFarms API is running');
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
