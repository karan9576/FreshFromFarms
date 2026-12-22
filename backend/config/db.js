const mongoose = require('mongoose');
const dns = require('dns');

// Force Node.js DNS resolver to use Google DNS for Atlas SRV records.
// This works around local Windows/ISP router DNS problems. Hosted platforms
// (Vercel sets VERCEL) keep their own resolver.
if (!process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  } catch (e) {
    console.warn('DNS server configuration failed, using default system DNS.');
  }
}

// One shared connection per server instance. On serverless hosts an instance
// can take requests right after it starts, so requests wait for this promise
// (see ensureDB) instead of failing while the connection is still opening.
let connecting = null;

const connectDB = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve(true);
  if (!connecting) {
    mongoose.set('bufferCommands', false);
    connecting = mongoose
      .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/freshfromfarms', {
        serverSelectionTimeoutMS: 5000
      })
      .then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return true;
      })
      .catch((err) => {
        console.error(`Database Connection Warning: ${err.message}`);
        connecting = null; // let the next request try again
        return false;
      });
  }
  return connecting;
};

// Express middleware: wait for the database before handling an API request.
const ensureDB = async (req, res, next) => {
  if (await connectDB()) return next();
  res.status(503).json({ message: 'The store is waking up. Please try again in a moment.' });
};

module.exports = connectDB;
module.exports.ensureDB = ensureDB;
