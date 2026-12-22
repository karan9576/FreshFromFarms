const crypto = require('crypto');

// Never fall back to a hard-coded secret: anyone reading the source could forge logins.
// If a secret is missing we use a random one for this process (users just get logged out on restart).
const getSecret = (name) => {
  const value = (process.env[name] || '').trim();
  if (value) return value;
  // On Vercel many instances run at once, so a per-process secret would log users out
  // between requests. Fail loudly instead so the missing setting is noticed at once.
  if (process.env.VERCEL) throw new Error(`${name} must be set in the Vercel project's environment variables.`);
  console.warn(`[Security] ${name} is not set. Using a random per-process secret; set it in the environment.`);
  return crypto.randomBytes(48).toString('hex');
};

module.exports = {
  JWT_SECRET: getSecret('JWT_SECRET'),
  SESSION_SECRET: getSecret('SESSION_SECRET')
};
