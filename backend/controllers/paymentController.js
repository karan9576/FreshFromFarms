const Razorpay = require('razorpay');
const crypto = require('crypto');
const Stat = require('../models/Stat');
const Order = require('../models/Order');

const getRazorpayInstance = () => {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) {
    throw new Error('Payment gateway is not configured.');
  }
  return {
    instance: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret
  };
};

// Server-side price list: the browser never decides what a customer pays.
const PRICE_LIST = {
  raw: { '50g': 79, '100g': 139, '1kg': 899 },
  salted: { '50g': 89, '100g': 159, '1kg': 999 },
  flavoured: { '50g': 99, '100g': 179, '1kg': 1099 }
};

const categoryFor = (name = '') => {
  const n = String(name).toLowerCase();
  if (n.includes('salt')) return 'salted';
  if (n.includes('raw') || n.includes('foxnut') || n.includes('plain')) return 'raw';
  return 'flavoured';
};

// Returns { items, total } priced on the server, or null if the cart is invalid
const priceCart = (cartItems) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0 || cartItems.length > 50) return null;
  const items = [];
  for (const item of cartItems) {
    const name = typeof item?.name === 'string' ? item.name.replace(/<[^>]*>?/g, '').trim().slice(0, 100) : '';
    const weight = typeof item?.weight === 'string' ? item.weight.trim() : '';
    const quantity = Number(item?.quantity);
    const price = PRICE_LIST[categoryFor(name)][weight];
    if (!name || !price || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return null;
    items.push({ name, weight, price, quantity });
  }
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return { items, total };
};

const cleanShipping = (info = {}) => {
  const clean = (v, max = 200) => (typeof v === 'string' ? v.replace(/<[^>]*>?/g, '').trim().slice(0, max) : '');
  return {
    email: clean(info.email, 254).toLowerCase(),
    phone: clean(info.phone, 20),
    addressLine1: clean(info.addressLine1),
    addressLine2: clean(info.addressLine2),
    city: clean(info.city, 80),
    state: clean(info.state, 80),
    pincode: clean(info.pincode, 6)
  };
};

const shippingIsValid = (s) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email) && s.phone.length >= 10 && s.addressLine1 &&
  s.city && s.state && /^\d{6}$/.test(s.pincode);

exports.createOrder = async (req, res) => {
  try {
    const priced = priceCart(req.body.cartItems);
    if (!priced) {
      return res.status(400).json({ message: 'Your cart is invalid. Please refresh and try again.' });
    }

    const { instance, keyId } = getRazorpayInstance();
    const order = await instance.orders.create({
      amount: Math.round(priced.total * 100), // INR -> paise
      currency: 'INR',
      receipt: `receipt_${Date.now()}`
    });
    res.json({ ...order, key: keyId });
  } catch (error) {
    console.error('Error creating Razorpay order:', error?.error?.description || error.message);
    res.status(500).json({ message: 'Error creating payment order. Please try again.' });
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, cartItems, shippingInfo } = req.body;
    const { instance, keySecret } = getRazorpayInstance();
    const sign = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac('sha256', keySecret)
      .update(sign.toString())
      .digest('hex');

    const sigOk = razorpay_signature.length === expectedSign.length &&
      crypto.timingSafeEqual(Buffer.from(razorpay_signature), Buffer.from(expectedSign));

    if (sigOk) {
      // A payment can only create one order
      const existing = await Order.findOne({ razorpayOrderId: razorpay_order_id });
      if (existing) {
        return res.json({ message: 'Payment verified successfully', orderId: existing._id });
      }

      const shipping = cleanShipping(shippingInfo);
      const priced = priceCart(cartItems);
      if (!priced || !shippingIsValid(shipping)) {
        return res.status(400).json({ message: 'Order details are incomplete. Please contact support with your payment ID.' });
      }

      // 1. Fetch order details to get transaction amount (converted to INR)
      const orderDetails = await instance.orders.fetch(razorpay_order_id);
      const amountInRupees = (orderDetails.amount || 0) / 100;
      if (Math.round(priced.total * 100) !== orderDetails.amount) {
        console.error('[verifyPayment] Cart does not match paid amount', razorpay_order_id);
        return res.status(400).json({ message: 'Cart does not match the payment. Please contact support with your payment ID.' });
      }

      // 2. Increment database daily stats revenue field
      const today = new Date().toISOString().split('T')[0];
      await Stat.findOneAndUpdate(
        { date: today },
        { $inc: { revenue: amountInRupees } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );

      // 3. Save verified Order record in database
      const newOrder = await Order.create({
        user: req.user ? req.user._id : null,
        ...shipping,
        items: priced.items,
        totalAmount: amountInRupees,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        status: 'Paid'
      });

      // 4. Send invoice confirmation email
      try {
        const emailService = require('../services/emailService');
        emailService.sendOrderConfirmationEmail(newOrder);
        emailService.sendAdminNewOrderNotification(newOrder);
      } catch (err) {
        console.error('Error triggering order confirmation email notification:', err);
      }

      return res.json({ message: 'Payment verified successfully', orderId: newOrder._id });
    } else {
      return res.status(400).json({ message: 'Invalid signature sent!' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error verifying payment' });
  }
};

exports.createCodOrder = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Please login to continue' });
    }

    const priced = priceCart(req.body.cartItems);
    const shipping = cleanShipping(req.body.shippingInfo);
    if (!priced) {
      return res.status(400).json({ message: 'Cart items are required.' });
    }
    if (!shippingIsValid(shipping)) {
      return res.status(400).json({ message: 'Please fill in all delivery details.' });
    }

    const newOrder = await Order.create({
      user: req.user._id,
      ...shipping,
      items: priced.items,
      totalAmount: priced.total,
      razorpayOrderId: `COD_${Date.now()}`,
      razorpayPaymentId: `COD_PAY_${Date.now()}`,
      status: 'Pending (COD)'
    });

    try {
      const emailService = require('../services/emailService');
      emailService.sendOrderConfirmationEmail(newOrder);
      emailService.sendAdminNewOrderNotification(newOrder);
    } catch (err) {
      console.error('Error triggering COD order email notification:', err);
    }

    return res.json({ message: 'COD Order placed successfully!', orderId: newOrder._id });
  } catch (error) {
    console.error('Error placing COD order:', error);
    res.status(500).json({ message: 'Error creating COD order' });
  }
};
