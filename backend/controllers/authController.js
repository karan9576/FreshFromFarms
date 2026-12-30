const passport = require('passport');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Order = require('../models/Order');
const TtsUsage = require('../models/TtsUsage');
const emailService = require('../services/emailService');
const { FREE_DELIVERY_FROM, DELIVERY_PERCENT, deliveryCharge, freeOnEveryOrder, couponLabel, amountOff, getSiteOffer } = require('../services/pricing');
const { getMinOrderPacks } = require('../services/settings');
const { RETURN_POLICY } = require('../data/returnPolicy');
const { withReviewed } = require('./reviewController');
const { resetAuthAttempt } = require('../middleware/rateLimiter');

const { JWT_SECRET } = require('../config/secrets');

// 6-digit code from a cryptographically secure source
const newVerificationCode = () => crypto.randomInt(100000, 1000000).toString();

// Only these fields ever leave the server for a user (never the password hash or codes)
const publicUser = (user) => ({
  _id: user._id,
  displayName: user.displayName,
  name: user.displayName,
  email: user.email,
  picture: user.picture,
  isAdmin: user.isAdmin
});

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Fields a guest may see when tracking an order (no phone / full address)
const publicOrder = (o) => ({
  _id: o._id,
  status: o.status,
  items: o.items,
  totalAmount: o.totalAmount,
  city: o.city,
  state: o.state,
  createdAt: o.createdAt
});

exports.googleLogin = passport.authenticate('google', { scope: ['profile', 'email'], session: false });

exports.googleCallback = (req, res, next) => {
  const frontend = process.env.FRONTEND_URL || 'http://localhost:5173';
  passport.authenticate('google', { session: false }, (err, user) => {
    if (err || !user) {
      return res.redirect(`${frontend}/login?error=auth_failed`);
    }

    // The browser keeps this token and sends it as "Authorization: Bearer"
    const token = jwt.sign(
      { id: user._id, isAdmin: user.isAdmin },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    return res.redirect(`${frontend}/login-success#token=${token}`);
  })(req, res, next);
};

// Logging out is done in the browser (it forgets the token); this just sends the
// visitor back to the shop, and clears the cookie older versions of the site set.
exports.logout = (req, res) => {
  res.clearCookie('connect.sid', { path: '/' });
  res.redirect(process.env.FRONTEND_URL || 'http://localhost:5173');
};

exports.getCurrentUser = (req, res) => {
  if (req.user) {
    res.json(publicUser(req.user));
  } else {
    res.status(401).json({ message: 'Not authenticated' });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(await withReviewed(orders));
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving your orders' });
  }
};

exports.trackGuestOrder = async (req, res) => {
  try {
    const { orderId, email } = req.body;
    if (!email || !orderId) {
      return res.status(400).json({ message: 'Order ID and email address are both required to track an order.' });
    }
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ message: 'Invalid Order ID format. It must be a 24-character hex string.' });
    }

    const order = await Order.findOne({
      _id: orderId,
      email: new RegExp(`^${escapeRegex(email.trim())}$`, 'i')
    });

    if (!order) {
      return res.status(404).json({ message: 'No matching order found for this Order ID and email.' });
    }

    return res.json(await withReviewed([publicOrder(order)]));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error tracking orders' });
  }
};

exports.register = async (req, res) => {
  try {
    const { displayName, email, password } = req.body;

    if (!displayName || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    const emailNormalized = email.toLowerCase().trim();

    // Check if user already exists
    const existingUser = await User.findOne({ email: emailNormalized });
    if (existingUser) {
      // If user exists but is not verified, allow them to overwrite registration with new code
      if (!existingUser.isVerified) {
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        existingUser.displayName = displayName.trim();
        existingUser.password = hashedPassword;
        
        const verificationCode = newVerificationCode();
        existingUser.verificationCode = verificationCode;
        existingUser.verificationCodeExpires = new Date(Date.now() + 3600000);
        
        await existingUser.save();
        const resent = await emailService.sendVerificationEmail(existingUser.email, existingUser.displayName, verificationCode).then(() => true, () => false);

        return res.status(201).json({
          message: resent
            ? 'Verification code resent to your email. Please verify to complete registration.'
            : "We couldn't send your verification code right now. Please tap \"Resend code\" in a minute.",
          emailSent: resent,
          email: existingUser.email,
          requiresVerification: true
        });
      }
      return res.status(400).json({ message: 'A user with this email address already exists' });
    }

    // Hash the password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Generate verification code
    const verificationCode = newVerificationCode();
    const verificationCodeExpires = new Date(Date.now() + 3600000); // 1 hour expiration

    // Create the user (unverified by default)
    const adminEmails = (process.env.ADMIN_EMAIL || '').split(',').map(e => e.trim().toLowerCase());
    const isAdmin = adminEmails.includes(emailNormalized);

    const newUser = new User({
      displayName: displayName.trim(),
      email: emailNormalized,
      password: hashedPassword,
      isVerified: false,
      verificationCode,
      verificationCodeExpires,
      isAdmin
    });

    await newUser.save();

    // Send verification email (the account is kept even if sending fails, so "Resend code" works)
    const sent = await emailService.sendVerificationEmail(newUser.email, newUser.displayName, verificationCode).then(() => true, () => false);

    res.status(201).json({
      message: sent
        ? 'Verification code sent to your email. Please verify to complete registration.'
        : "Your account is created, but we couldn't send the verification code right now. Please tap \"Resend code\" in a minute.",
      emailSent: sent,
      email: newUser.email,
      requiresVerification: true
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Error registering new user. Please try again.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const emailNormalized = email.toLowerCase().trim();

    const user = await User.findOne({ email: emailNormalized });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // Check if it is a Google-only account (no password set)
    if (!user.password) {
      return res.status(400).json({ message: 'This account is set up with Google Login. Please sign in with Google.' });
    }

    // Compare passwords
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // Sync isAdmin state dynamically from environment configurations
    const adminEmails = (process.env.ADMIN_EMAIL || '').split(',').map(e => e.trim().toLowerCase());
    const isAdmin = adminEmails.includes(user.email.toLowerCase());
    if (user.isAdmin !== isAdmin) {
      user.isAdmin = isAdmin;
      await user.save();
    }

    // Check if account is verified
    if (!user.isVerified) {
      const verificationCode = newVerificationCode();
      user.verificationCode = verificationCode;
      user.verificationCodeExpires = new Date(Date.now() + 3600000);
      await user.save();

      const sent = await emailService.sendVerificationEmail(user.email, user.displayName, verificationCode).then(() => true, () => false);

      return res.status(403).json({
        message: sent
          ? 'Your email address is not verified. A new code has been sent to your inbox.'
          : "Your email address is not verified, and we couldn't send a new code right now. Please try again in a minute.",
        email: user.email,
        requiresVerification: true
      });
    }

    // Sign JWT
    const token = jwt.sign(
      { id: user._id, isAdmin: user.isAdmin },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Reset rate limiter failed attempt count on successful login
    await resetAuthAttempt(req, user.email);

    res.json({
      token,
      user: publicUser(user)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Error logging in. Please try again.' });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ message: 'Email and verification code are required' });
    }

    const emailNormalized = email.toLowerCase().trim();
    const user = await User.findOne({ email: emailNormalized });

    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'This account is already verified. Please log in.' });
    }

    if (!user.verificationCode || user.verificationCode !== code.trim()) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    if (user.verificationCodeExpires < new Date()) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' });
    }

    // Set verified and sync admin status
    const adminEmails = (process.env.ADMIN_EMAIL || '').split(',').map(e => e.trim().toLowerCase());
    const isAdmin = adminEmails.includes(user.email.toLowerCase());
    
    user.isVerified = true;
    user.isAdmin = isAdmin;
    user.verificationCode = undefined;
    user.verificationCodeExpires = undefined;
    await user.save();

    // Trigger welcome signup email asynchronously
    emailService.sendInBackground(emailService.sendSignupEmail(user.email, user.displayName), 'Welcome email');

    // Track signup stat
    try {
      const Stat = require('../models/Stat');
      const today = require('../utils/day').dayKey();
      await Stat.findOneAndUpdate(
        { date: today },
        { $inc: { signups: 1 } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );
    } catch (statErr) {
      console.error('Stat update failed:', statErr.message);
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user._id, isAdmin: user.isAdmin },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    // Reset rate limiter failed attempt count on successful verification
    await resetAuthAttempt(req, user.email);

    res.json({
      token,
      user: publicUser(user)
    });
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ message: 'Error verifying code. Please try again.' });
  }
};

exports.resendVerificationCode = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email address is required' });
    }

    const emailNormalized = email.toLowerCase().trim();
    const user = await User.findOne({ email: emailNormalized });

    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'This account is already verified' });
    }

    // Generate new code
    const verificationCode = newVerificationCode();
    user.verificationCode = verificationCode;
    user.verificationCodeExpires = new Date(Date.now() + 3600000);
    await user.save();

    await emailService.sendVerificationEmail(user.email, user.displayName, verificationCode);

    res.json({ message: 'A new verification code has been sent to your email.' });
  } catch (error) {
    if (error instanceof emailService.EmailError) {
      return res.status(503).json({ message: "We couldn't send the code right now. Please try again in a few minutes." });
    }
    console.error('Resend error:', error);
    res.status(500).json({ message: 'Error resending verification code. Please try again.' });
  }
};

exports.subscribeNewsletter = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email address is required' });
    }

    const emailNormalized = email.toLowerCase().trim();

    // The welcome email carries the coupon currently announced on the site, if there is one
    const live = await getSiteOffer();
    await emailService.sendNewsletterSignupEmail(emailNormalized, live && { code: live.code, label: couponLabel(live), short: amountOff(live) });

    res.json({ message: live
      ? 'Thank you! You have successfully subscribed. Check your inbox for your discount code!'
      : 'Thank you! You have successfully subscribed.' });
  } catch (error) {
    if (error instanceof emailService.EmailError) {
      return res.status(503).json({ message: "We couldn't send your welcome email right now. Please try again in a few minutes." });
    }
    console.error('Newsletter subscription error:', error);
    res.status(500).json({ message: 'Error processing subscription. Please try again.' });
  }
};

exports.submitContactForm = async (req, res) => {
  try {
    const { name, email, phone, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ message: 'Name, email, and message are required' });
    }

    const emailNormalized = email.toLowerCase().trim();

    // Trigger customer inquiry email notification to care.freshfromfarms@gmail.com
    await emailService.sendContactFormEmail(name.trim(), emailNormalized, phone ? phone.trim() : 'N/A', message.trim());

    res.json({ message: 'Thank you! Your message has been sent successfully. We will get back to you shortly.' });
  } catch (error) {
    if (error instanceof emailService.EmailError) {
      return res.status(503).json({ message: "Sorry, we couldn't send your message right now. Please email care.freshfromfarms@gmail.com or call +91 98704 15174." });
    }
    console.error('Contact form submission error:', error);
    res.status(500).json({ message: 'Error sending your message. Please try again.' });
  }
};

// The assistant quotes products, pack sizes and prices from the live catalogue,
// so chat and calls always say what the shop page says. null = could not be read.
const loadCatalogue = async () => {
  try {
    const Product = require('../models/Product');
    return await Product.find({ visible: { $ne: false } }).sort({ sortOrder: 1 }).limit(20).lean();
  } catch (err) {
    console.warn('[Assistant] Could not load live catalogue:', err.message);
    return null;
  }
};

const STOCK_LABEL = { available: 'in stock', out_of_stock: 'out of stock' };
const packPrices = (p, money) => (p.variants?.length
  ? p.variants.map((v) => `${v.weight} = ${money(v.price)}`).join(', ')
  : money(p.price));
const productLine = (p, money) => `${p.name} (${STOCK_LABEL[p.status] || 'coming soon'}): ${packPrices(p, money)}`;

const inRupeeSign = (n) => `₹${n}`;
const inSpokenRupees = (n) => `${n} rupees`;

// The smallest order (Admin > Settings). null = could not be read, 1 = no minimum.
const loadMinOrder = async () => {
  try {
    return await getMinOrderPacks();
  } catch (err) {
    console.warn('[Assistant] Could not load the minimum order:', err.message);
    return null;
  }
};
const minOrderRule = (packs) => {
  if (!packs) return 'Minimum order on the website: could not be loaded. If asked, say the cart shows it.';
  if (packs === 1) return 'Minimum order on the website: none. Customers can order a single pack.';
  return `Minimum order on the website: ${packs} packs in total, in any mix of sizes. Checkout does not work with fewer. Say this when a customer asks about buying or about one pack.`;
};

// Rules added to the assistant's prompt when a customer talks to it on a voice call.
const buildVoiceRules = (lang, alwaysFree) => {
  const language = lang === 'en' ? 'English' : 'Hindi';
  return `
7. VOICE CALL MODE (this conversation is a spoken call through the "Call us" button on the website):
   - The customer chose ${language}. Reply in the language the customer speaks; if unsure, use ${language}. Write Hindi in Devanagari script.
   - Your reply will be read aloud. Use 1 to 3 short, natural sentences. No bullet points, no bold, no emojis, no links, no markdown.
   - Say amounts as "179 rupees" (or "179 रुपये"), never with the ₹ sign.
   - You are an AI assistant. If asked whether you are a human, say clearly that you are an AI assistant for FreshFromFarms.
   - Never ask for, repeat or accept card numbers, CVV, UPI PIN, OTP, bank details or passwords. If the customer starts to share them, stop them politely and say payment is only done on the secure checkout page.
   - Delivery (from the website FAQ): orders are dispatched within 1 to 2 business days, and delivery then takes 2 to 5 business days depending on location. ${alwaysFree ? 'Delivery is free across India on every order.' : `Delivery is free across India on orders of ${FREE_DELIVERY_FROM} rupees or more. Below that it is ${DELIVERY_PERCENT} percent of the order value.`}
   - You cannot place, change or cancel orders on a call. Guide the customer to the website for that.
   - If the customer wants to talk to a person, wants a call back, or you cannot answer, offer a call back: ask them to tap the call back button on the screen ("Request a call back" in English, "कॉल बैक मँगवाएँ" in Hindi) and type their name and phone number. Do not collect phone numbers by voice.
   - Keep the strict grounding rule above. If you do not know, say so briefly and offer the call back.`;
};

exports.submitCallbackRequest = async (req, res) => {
  try {
    const { name, phone, lang, note } = req.body;
    const message = [
      'Call back requested from the website voice agent.',
      `Preferred language: ${lang === 'en' ? 'English' : 'Hindi'}`,
      note ? `Customer note: ${note}` : ''
    ].filter(Boolean).join('\n');

    await emailService.sendCallbackRequestEmail(name, phone, message);
    res.json({ message: 'Thank you! Our team will call you back soon.' });
  } catch (error) {
    if (error instanceof emailService.EmailError) {
      return res.status(503).json({ message: "Sorry, we couldn't save your request right now. Please WhatsApp us on +91 98704 15174." });
    }
    console.error('Callback request error:', error);
    res.status(500).json({ message: 'Error saving your call back request. Please try again.' });
  }
};

const buildSystemPrompt = (products, money, offer, minOrder) => `
You are the official AI Customer Support Assistant for "FreshFromFarms", a premium brand selling high-quality raw Makhana (Indian Foxnuts / Water Lily Seeds).
Respond politely, concisely, and helpfully based on the following verified information about FreshFromFarms:

1. Brand Overview:
   - "FreshFromFarms" buys its water-cultivated makhana from Manihari, in the Katihar district of Bihar, and packs it in Bhagalpur. Do not say we own farms or grow it ourselves.
   - Size: 5 suta and above (about 16 mm or wider).
   - The makhana is raw (not roasted, no oil, salt or seasoning), 100% natural and preservative-free (0% added additives). Customers can eat it as it is or roast it at home.
   - Nutrition per 100 g (from the pack): 350 kcal, 9.7 g protein, 77 g carbohydrate, 0.1 g fat, no added sugar. Never claim it is rich in calcium, iron, fibre or antioxidants, or has a low glycemic index.
   - Never claim a GI tag, organic certification (do not call the product organic, even if its description does), customer ratings or review numbers. Customer reviews, when there are any, are on the product page.

2. Products and Collection:
${products?.length
    ? products.map((p) => `   - ${productLine(p, money)}. ${p.description || ''}`).join('\n') + '\n   - These are the only products and pack sizes on the website. If asked about any other flavour or size, say it is not on sale yet and do not give a price.\n   - Only items marked "in stock" can be ordered today. For "coming soon" or "out of stock" items, say so clearly.'
    : '   - The live price list could not be loaded. Do not quote any price or pack size; send the customer to the shop section of the website.'}

3. Promotional Offers and Delivery:
   - Delivery time: orders are dispatched within 1 to 2 business days, and delivery then takes 2 to 5 business days depending on location.
   - Delivery: ${freeOnEveryOrder(minOrder, products) ? 'free across India on every order. There is no delivery charge.' : `free on orders of ${money(FREE_DELIVERY_FROM)} or more. Below that, delivery is ${DELIVERY_PERCENT}% of the order value (for example ${money(deliveryCharge(400))} on an order of ${money(400)}).`}
   - ${minOrderRule(minOrder)}
${offer
    ? `   - Coupon: code "${offer.code}" gives ${couponLabel(offer, money)}. The customer types it in the cart before paying.${offer.firstOrderOnly || offer.oncePerCustomer ? ' They must be signed in to use it.' : ''}\n   - This is the only coupon you may mention.`
    : '   - There is no public coupon code right now. If asked, say so and never make one up.'}

4. Contact & Compliance Info:
   - FSSAI Registration Number: 20426121001137
   - GSTIN (GST Registration): 10ACJFA8885A1ZL
   - Support Email: care.freshfromfarms@gmail.com
   - Contact/WhatsApp Support: +91 9870415174 and +91 9576600246
   - Call Back SLA: We guarantee to respond to callback requests within 1 hour!

5. Checkout & Tracking:
   - Always point customers to ordering on the website first (choose a pack, Add to cart, pay online). Mention ordering on WhatsApp (+91 95766 00246) only if they ask for it or cannot order on the website. You cannot take an order yourself.
   - Bulk, office, wedding and gifting orders: the customer sends the form on the "Bulk Orders" page (freshfromfarms.shop/bulk) or a WhatsApp message to +91 95766 00246, and our team replies with a price. Never quote or promise a bulk price, discount or minimum quantity.
   - After a website order is delivered, the customer can review the product from the "Track Orders" page. WhatsApp orders are not on that page.
   - Registered users can track orders in their customer dashboard.
   - Guest users can track orders on the "Track Orders" page by entering their order ID and email address.
   - Payment is securely handled online via Razorpay.
   - Returns and cancellation: ${RETURN_POLICY} We give a replacement, not a refund. Full policy: the Returns policy page on the website.

Guidelines:
- Keep answers under 3-4 sentences when possible.
- **Strict Grounding Rule**: You must ONLY answer questions using the verified facts provided above. Do not hallucinate, speculate, or use external knowledge to make assumptions about FreshFromFarms products, stock availability, shipping policies, returns, or operations.
- If the customer asks about something NOT explicitly detailed in the verified facts (e.g. product details not listed), you MUST respond exactly: *"I apologize, but I do not have verified information regarding that query. Please submit a request on our Contact form or reach out to our team at care.freshfromfarms@gmail.com, and we will call you back within 1 hour."*
- If a user asks about something unrelated to the brand, gently redirect them back to FreshFromFarms.
- Use formatting (bullet points, bold text) to make your answers easy to scan.
`;

exports.chatWithAssistant = async (req, res) => {
  try {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ message: 'Conversation history (messages) is required' });
    }

    const lastUserMessage = String(messages[messages.length - 1].text || '');

    // Fetch logged-in user's order details from MongoDB
    let ordersContext = "No orders found for this user.";
    if (req.user && req.user.email) {
      const Order = require('../models/Order');
      const orders = await Order.find({ email: req.user.email }).sort({ createdAt: -1 }).limit(5);
      if (orders && orders.length > 0) {
        ordersContext = orders.map((o, idx) => {
          return `Order #${idx + 1}:
- ID: ${o._id}
- Reference ID: ${o.orderId || 'N/A'}
- Status: ${o.status}
- Total Amount: ₹${o.totalAmount}
- Date: ${new Date(o.createdAt).toLocaleDateString()}
- Items: ${o.items.map(i => `${i.name} (Qty: ${i.quantity})`).join(', ')}`;
        }).join('\n\n');
      }
    }

    const userEmail = req.user ? req.user.email : 'Not Logged In';
    const isVoice = req.body.mode === 'voice';
    const money = isVoice ? inSpokenRupees : inRupeeSign;
    const [products, offer, minOrder] = await Promise.all([loadCatalogue(), getSiteOffer(), loadMinOrder()]);
    const alwaysFree = freeOnEveryOrder(minOrder, products);
    const freeFrom = alwaysFree ? 'every order' : `orders of ${money(FREE_DELIVERY_FROM)} or more`;
    const dynamicPrompt = `${buildSystemPrompt(products, money, offer, minOrder)}

6. Current Logged-In User Information:
   - Email: ${userEmail}
   - Login Status: ${req.user ? 'Logged In' : 'Guest (Not Logged In)'}
   - User's Order History:
${ordersContext}

Instructions regarding User's Orders:
- If the user asks "where is my order", "status of my order", or "track my order", and they are logged in, directly reference their order status (e.g. "You have 1 active order #..., status is ...").
- If the user is NOT logged in and asks about order details, tell them to log in to their profile, or use the "Track Orders" link in the navbar to search for guest orders by entering their order ID and email address.
- Strictly do NOT disclose orders belonging to other emails. Only disclose orders present in the 'User's Order History' block above, which matches their logged-in email.
`;

    // Voice calls ("Call us" button): short spoken replies
    let promptForModel = dynamicPrompt;
    if (isVoice) {
      promptForModel = `${dynamicPrompt}\n${buildVoiceRules(req.body.lang, alwaysFree)}`;
    }

    // 1. Check if Gemini API key is configured
    if (process.env.GEMINI_API_KEY) {
      const apiKeyClean = process.env.GEMINI_API_KEY.trim().replace(/^['"]|['"]$/g, '');
      if (apiKeyClean && apiKeyClean !== 'undefined' && apiKeyClean !== 'null') {
        try {
          const models = [
            // Fastest working model first; gemini-3.5-flash hangs, so it is tried last.
            'gemini-3-flash-preview',
            'gemini-2.0-flash',
            'gemini-flash-latest',
            'gemini-1.5-flash',
            'gemini-1.5-flash-latest',
            'gemini-1.5-pro',
            'gemini-3.5-flash'
          ];
          if (isVoice) {
            // Voice calls: gemini-3-flash-preview allows only 20 free requests a day
            // (shared with the text chat), so calls use the free flash-lite model first.
            models.splice(0, models.length, 'gemini-flash-lite-latest', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-flash-lite-latest');
          }
          
          // Map messages format: user -> user, assistant -> model
          const contents = [
            {
              role: 'user',
              parts: [{ text: promptForModel }]
            },
            {
              role: 'model',
              parts: [{ text: "Understood. I will answer customer queries and reference the specific order details of the current logged-in user strictly as instructed." }]
            }
          ];

          // Append historical messages (limit to last 6 messages to save context limits)
          const activeHistory = messages.slice(-6);
          activeHistory.forEach(msg => {
            contents.push({
              role: msg.sender === 'user' ? 'user' : 'model',
              parts: [{ text: msg.text }]
            });
          });

          // Try each model in turn. Any error (404, 429, 5xx, timeout, empty
          // reply) moves on to the next model, and Google's own error text is
          // logged so the real cause shows in the Render logs.
          if (isVoice) {
            // Voice calls can't wait. Google's free models sometimes stall or return
            // "high demand", so a second call starts alongside the first if it is slow,
            // and the first answer wins.
            const voiceReply = await hedgedGemini({
              key: apiKeyClean,
              body: { contents },
              tag: '[Gemini voice]',
              plan: [
                { model: 'gemini-flash-lite-latest', at: 0 },
                { model: 'gemini-flash-lite-latest', at: 3000 },
                { model: 'gemini-flash-latest', at: 5000 },
                { model: 'gemini-3.8-flash', at: 7000 },
                { model: 'gemini-flash-lite-latest', at: 9000 },
                { model: 'gemini-3-flash-preview', at: 11000 }
              ],
              capMs: 16000
            });
            if (voiceReply) return res.json({ text: voiceReply.trim() });
            models.splice(0, models.length);
          }

          const GEMINI_TIMEOUT_MS = isVoice ? 8000 : 15000;
          const failures = [];
          for (const model of models) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
            const startedAt = Date.now();
            try {
              const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKeyClean}`;
              const geminiRes = await fetch(geminiUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({ contents }),
                signal: controller.signal
              });

              if (!geminiRes.ok) {
                let errBody = '';
                try { errBody = (await geminiRes.text()).slice(0, 800); } catch (_) { /* ignore */ }
                console.error(`[Gemini] ${model} -> HTTP ${geminiRes.status} after ${Date.now() - startedAt}ms: ${errBody}`);
                failures.push(`${model}:${geminiRes.status}`);
                continue;
              }

              const geminiData = await geminiRes.json();
              const replyText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

              if (replyText) {
                console.log(`[Gemini] ${model} replied in ${Date.now() - startedAt}ms`);
                return res.json({ text: replyText.trim() });
              }

              const finishReason = geminiData?.candidates?.[0]?.finishReason || geminiData?.promptFeedback?.blockReason || 'no text';
              console.error(`[Gemini] ${model} -> empty reply (${finishReason}) after ${Date.now() - startedAt}ms`);
              failures.push(`${model}:empty`);
            } catch (modelErr) {
              const reason = modelErr.name === 'AbortError' ? `timed out after ${GEMINI_TIMEOUT_MS}ms` : modelErr.message;
              console.error(`[Gemini] ${model} -> ${reason}`);
              failures.push(`${model}:${modelErr.name === 'AbortError' ? 'timeout' : 'error'}`);
            } finally {
              clearTimeout(timer);
            }
          }
          if (!isVoice) console.error(`[Gemini] all models failed (${failures.join(', ')}), using local fallback replies`);
        } catch (geminiErr) {
          console.error('Gemini API call failed, falling back to local search:', geminiErr.message);
        }
      }
    }

    // 2. Local smart keyword fallback engine
    const query = lastUserMessage.toLowerCase();
    let reply = "";

    if (/return|refund|cancel|replace|damag|broken|expired|wrong (item|product|pack|order)/.test(query)) {
      reply = RETURN_POLICY;
    } else if (/bulk|wholesale|gift|wedding|corporate/.test(query)) {
      reply = "For bulk, office, wedding or gifting orders, please fill in the form on our **Bulk Orders** page (freshfromfarms.shop/bulk) or WhatsApp us on **+91 95766 00246**. We will reply with a price.";
    } else if (query.includes('price') || query.includes('cost') || query.includes('rate') || query.includes('collect')) {
      reply = products?.length
        ? `Our products and prices:\n${products.map((p) => `• **${p.name}** (${STOCK_LABEL[p.status] || 'coming soon'}): ${packPrices(p, money)}`).join('\n')}`
        : "I can't load our prices right now. Please see the shop section of our website for current pack sizes and prices.";
    } else if (query.includes('coupon') || query.includes('discount') || query.includes('offer') || query.includes('promo')) {
      reply = offer
        ? `Yes! Use the code **${offer.code}** in your cart to get **${couponLabel(offer, money)}**.${offer.firstOrderOnly || offer.oncePerCustomer ? ' Please sign in first.' : ''} Delivery is free on ${freeFrom}.`
        : `There is no coupon code right now. Delivery is free on ${freeFrom}.`;
    } else if (query.includes('minimum') || query.includes('shipping') || query.includes('delivery') || query.includes('charge')) {
      reply = `${minOrder > 1 ? `The minimum order is **${minOrder} packs**, in any mix of sizes. ` : minOrder === 1 ? 'There is no minimum order. ' : ''}Delivery is **free** on ${freeFrom}.${alwaysFree ? '' : ` Below that, delivery is ${DELIVERY_PERCENT}% of the order value.`} We dispatch within 1 to 2 business days, and delivery then takes 2 to 5 business days.`;
    } else if (query.includes('contact') || query.includes('phone') || query.includes('whatsapp') || query.includes('call') || query.includes('email')) {
      reply = "You can reach our support team here:\n" +
              "• **Phone/WhatsApp**: +91 9870415174 / +91 9576600246\n" +
              "• **Order on WhatsApp**: +91 95766 00246\n" +
              "• **Email**: care.freshfromfarms@gmail.com\n" +
              "• **Callback SLA**: Submit our contact form and we will call you back within **1 hour**!";
    } else if (query.includes('fssai') || query.includes('gst') || query.includes('licence') || query.includes('compliance')) {
      reply = "FreshFromFarms is fully compliant and registered:\n" +
              "• **FSSAI Registration No**: 20426121001137\n" +
              "• **GSTIN**: 10ACJFA8885A1ZL";
    } else if (query.includes('status') || query.includes('track') || query.includes('where is my order') || query.includes('my order')) {
      if (req.user && req.user.email) {
        const Order = require('../models/Order');
        const orders = await Order.find({ email: req.user.email }).sort({ createdAt: -1 }).limit(5);
        if (orders && orders.length > 0) {
          const orderLines = orders.map((o, idx) => {
            return `• **Order Reference ID**: ${o.orderId || o._id} | **Status**: ${o.status} | **Total**: ₹${o.totalAmount} | **Items**: ${o.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}`;
          }).join('\n');
          reply = `Here is your recent order history for **${req.user.email}**:\n${orderLines}`;
        } else {
          reply = `You are logged in as **${req.user.email}**, but we could not find any order records matching your account email.`;
        }
      } else {
        reply = "To check your order information, please **Log In** to your account. If you checked out as a guest, please use the **Track Orders** page in the navigation bar to search for guest orders by entering your order ID and email address.";
      }
    } else if (query.includes('preservative') || query.includes('organic') || query.includes('natural') || query.includes('bihar')) {
      reply = "Our foxnuts come from Manihari, in the Katihar district of Bihar. They are **100% natural**, water-cultivated, sold raw, and **100% preservative-free** with no added chemicals.";
    } else {
      reply = "Hello! I am your Fresh Farm Assistant. I can help you with questions about our Makhana prices, delivery fees, order tracking, compliance, and custom bulk inquiries. Ask me anything!";
    }

    res.json({ text: reply });
  } catch (error) {
    console.error('Chatbot handler error:', error);
    res.status(500).json({ message: 'Error processing chat assistant request' });
  }
};

// Natural voice for the "Call us" voice agent: Google Cloud Text-to-Speech
// (Chirp 3 HD). The key is read from GOOGLE_TTS_API_KEY on the server and is
// never sent to the browser. With no key set, the browser's own voice is used.
const TTS_MONTHLY_CHAR_LIMIT = 900000; // stays under Google's 1M free characters a month
const TTS_VOICES = {
  hi: process.env.GOOGLE_TTS_VOICE_HI || 'hi-IN-Chirp3-HD-Aoede',
  en: process.env.GOOGLE_TTS_VOICE_EN || 'en-IN-Chirp3-HD-Aoede',
};

exports.textToSpeech = async (req, res) => {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) return res.status(503).json({ fallback: true, message: 'Cloud voice not set up' });

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 1000) {
    return res.status(400).json({ message: 'Text is required (up to 1000 characters).' });
  }
  const lang = req.body?.lang === 'hi' || /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
  const voiceName = TTS_VOICES[lang];

  // Free-tier guard: Chirp 3 HD is free for the first 1M characters a month. Stop at 900k and use the browser voice.
  const month = new Date().toISOString().slice(0, 7);
  let usedSoFar = 0;
  try {
    const usage = await TtsUsage.findOne({ month }).lean();
    usedSoFar = usage ? usage.chars : 0;
  } catch (err) {
    console.error(`[TTS] usage check failed, using browser voice: ${err.message}`);
    return res.status(503).json({ fallback: true, message: 'Cloud voice paused' });
  }
  if (usedSoFar + text.length > TTS_MONTHLY_CHAR_LIMIT) {
    console.warn(`[TTS] monthly cap reached (${usedSoFar}/${TTS_MONTHLY_CHAR_LIMIT} chars in ${month}); using browser voice`);
    return res.status(503).json({ fallback: true, message: 'Monthly free voice limit reached' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const started = Date.now();
  try {
    const ttsRes = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: voiceName.slice(0, 5), name: voiceName },
        audioConfig: { audioEncoding: 'MP3' },
      }),
      signal: controller.signal,
    });
    const data = await ttsRes.json().catch(() => ({}));
    if (!ttsRes.ok || !data.audioContent) {
      console.error(`[TTS] Google error ${ttsRes.status}: ${data?.error?.message || 'no audio'}`);
      return res.status(502).json({ fallback: true, message: 'Cloud voice failed' });
    }
    let total = usedSoFar + text.length;
    try {
      const updated = await TtsUsage.findOneAndUpdate({ month }, { $inc: { chars: text.length } }, { upsert: true, new: true }).lean();
      total = updated.chars;
    } catch (err) {
      console.error(`[TTS] usage update failed: ${err.message}`);
    }
    console.log(`[TTS] ${voiceName} ${text.length} chars in ${Date.now() - started}ms; ${month} total ${total}/${TTS_MONTHLY_CHAR_LIMIT}`);
    res.json({ audio: data.audioContent, format: 'mp3' });
  } catch (err) {
    console.error(`[TTS] request failed: ${err.name === 'AbortError' ? 'timed out' : err.message}`);
    res.status(502).json({ fallback: true, message: 'Cloud voice failed' });
  } finally {
    clearTimeout(timer);
  }
};

// Speech-to-text for the voice call on phones whose browser speech recognition
// is unreliable (iPhone Safari, Chrome on iPhone, Firefox). The browser records
// one spoken turn as 16 kHz mono WAV and sends it here; Gemini (same key as the
// chat) writes down the words. A 10 s turn is about 320 audio tokens.
// Races Gemini calls: each plan entry starts at its "at" time (or at once if an
// earlier call fails fast), and the first non-empty answer wins. Returns null if
// all fail or capMs passes. Errors are logged with any key masked.
function hedgedGemini({ key, body, plan, tag, capMs }) {
  const steps = plan.map(p => ({ ...p }));
  const controllers = [];
  return new Promise((resolve) => {
    let done = false;
    let failed = 0;
    const timers = [];
    const finish = (value) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      controllers.forEach(c => { try { c.abort(); } catch (_) { /* ignore */ } });
      resolve(value);
    };
    const launch = (i) => {
      if (done) return;
      const { model } = steps[i];
      const controller = new AbortController();
      controllers.push(controller);
      const startedAt = Date.now();
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      }).then(async (r) => {
        if (!r.ok) {
          let errBody = '';
          try { errBody = await r.text(); } catch (_) { /* ignore */ }
          const quota = [...errBody.matchAll(/"(quotaId|retryDelay)":\s*"([^"]+)"/g)].map(m => `${m[1]}=${m[2]}`).join(' ');
          const msg = (errBody.match(/"message":\s*"([^"]{0,120})/) || [])[1] || '';
          throw new Error(`HTTP ${r.status} ${quota || msg}`.replace(/key=[^&\s]+/g, 'key=***'));
        }
        const data = await r.json();
        const text = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
        if (!text) throw new Error('empty reply');
        console.log(`${tag} ${model} #${i + 1} replied in ${Date.now() - startedAt}ms`);
        finish(text);
      }).catch((e) => {
        if (done) return;
        console.error(`${tag} ${model} #${i + 1} -> ${e.name === 'AbortError' ? 'aborted' : e.message}`);
        failed += 1;
        const next = steps.findIndex((p, j) => j > i && !p.started);
        if (next !== -1) { steps[next].started = true; launch(next); }
        if (failed >= steps.length) finish(null);
      });
    };
    steps.forEach((p, i) => {
      timers.push(setTimeout(() => { if (!p.started) { p.started = true; launch(i); } }, p.at));
    });
    timers.push(setTimeout(() => { if (!done) { console.error(`${tag} gave up after ${capMs}ms`); finish(null); } }, capMs));
  });
}

exports.speechToText = async (req, res) => {
  try {
    const audio = typeof req.body.audio === 'string' ? req.body.audio : '';
    const lang = req.body.lang === 'en' ? 'en' : 'hi';
    if (!audio || audio.length > 1400000 || !/^[A-Za-z0-9+/=]+$/.test(audio)) {
      return res.status(400).json({ message: 'Invalid audio' });
    }
    const key = (process.env.GEMINI_API_KEY || '').trim().replace(/^['"]|['"]$/g, '');
    if (!key) return res.status(503).json({ message: 'Speech service not configured' });

    const instruction = 'Transcribe what the speaker says in this audio, word for word. '
      + `The caller is a customer of an Indian makhana shop and most likely speaks ${lang === 'en' ? 'English (Indian accent), maybe mixed with Hindi' : 'Hindi, maybe mixed with English words'}. `
      + 'Write Hindi words in Devanagari and English words in Latin letters. '
      + 'Return only the spoken words, with no quotes, labels or notes. If there is no clear human speech, return exactly: <none>';

    // A single Gemini call sometimes hangs for many seconds, so calls are "hedged":
    // if no answer comes within a few seconds, a second call starts alongside the
    // first, and whichever answers first wins. gemini-2.0-flash is retired (404);
    // gemini-3-flash-preview's free daily cap is shared with the chat, so it goes last.
    const plan = [
      { model: 'gemini-flash-lite-latest', at: 0 },
      { model: 'gemini-flash-lite-latest', at: 2500 },
      { model: 'gemini-flash-latest', at: 5000 },
      { model: 'gemini-3.8-flash', at: 7500 },
      { model: 'gemini-3-flash-preview', at: 10000 }
    ];
    const audioSecs = Math.round(audio.length * 0.75 / 32000 * 10) / 10;
    const controllers = [];
    const callModel = async (model, attempt) => {
      const controller = new AbortController();
      controllers.push(controller);
      const startedAt = Date.now();
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/wav', data: audio } }, { text: instruction }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 300 }
        }),
        signal: controller.signal
      });
      if (!r.ok) {
        let errBody = '';
        try { errBody = await r.text(); } catch (_) { /* ignore */ }
        const quota = [...errBody.matchAll(/"(quotaId|quotaMetric|retryDelay)":\s*"([^"]+)"/g)].map(m => `${m[1]}=${m[2]}`).join(' ');
        const msg = (errBody.match(/"message":\s*"([^"]{0,160})/) || [])[1] || '';
        throw new Error(`HTTP ${r.status} ${quota || msg}`.replace(/key=[^&\s]+/g, 'key=***'));
      }
      const data = await r.json();
      let text = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(' ').trim();
      if (/^<none>$/i.test(text) || !text) text = '';
      text = text.replace(/^["'“”]+|["'“”]+$/g, '').trim();
      console.log(`[STT] ${model} #${attempt} ${lang} ${audioSecs}s audio -> ${text.length} chars in ${Date.now() - startedAt}ms`);
      return text;
    };

    const text = await new Promise((resolve) => {
      let done = false;
      let failed = 0;
      const timers = [];
      const finish = (value) => {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        controllers.forEach(c => { try { c.abort(); } catch (_) { /* ignore */ } });
        resolve(value);
      };
      const launch = (i) => {
        if (done) return;
        const { model } = plan[i];
        callModel(model, i + 1).then(finish).catch((e) => {
          if (done) return;
          console.error(`[STT] ${model} #${i + 1} -> ${e.name === 'AbortError' ? 'aborted' : e.message}`);
          failed += 1;
          // A fast failure starts the next call at once rather than waiting its turn.
          const next = plan.findIndex((p, j) => j > i && !p.started);
          if (next !== -1) { plan[next].started = true; launch(next); }
          if (failed >= plan.length) finish(null);
        });
      };
      plan.forEach((p, i) => {
        timers.push(setTimeout(() => { if (!p.started) { p.started = true; launch(i); } }, p.at));
      });
      timers.push(setTimeout(() => { if (!done) { console.error('[STT] gave up after 14s'); finish(null); } }, 14000));
    });
    if (text !== null) return res.json({ text });
    return res.status(502).json({ message: 'Speech service failed' });
  } catch (err) {
    console.error('[STT] error:', err.message);
    return res.status(500).json({ message: 'Speech service failed' });
  }
};
