const Razorpay = require('razorpay');
const crypto = require('crypto');
const Stat = require('../models/Stat');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { buildBill } = require('../services/pricing');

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

// Prices always come from the product database, never from the browser.
// Returns { items, total }, or { error } when the cart can't be bought.
const priceCart = async (cartItems, { paid = false } = {}) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0 || cartItems.length > 50) return { error: 'Your cart is empty or invalid.' };
  const wanted = cartItems.map((item) => ({
    key: typeof item?.slug === 'string' ? item.slug.trim().toLowerCase().slice(0, 80) : '',
    name: typeof item?.name === 'string' ? item.name.replace(/<[^>]*>?/g, '').trim().slice(0, 100) : '',
    weight: typeof item?.weight === 'string' ? item.weight.trim().replace(/\s+/g, '') : '',
    quantity: Number(item?.quantity)
  }));
  const products = await Product.find({
    $or: [{ slug: { $in: wanted.map((w) => w.key).filter(Boolean) } }, { name: { $in: wanted.map((w) => w.name).filter(Boolean) } }]
  });
  const items = [];
  for (const w of wanted) {
    const product = products.find((p) => (w.key && p.slug === w.key)) || products.find((p) => p.name === w.name);
    if (!product || product.visible === false) return { error: `${w.name || 'An item'} is no longer available.` };
    // Once a customer has paid, a later stock change must not block recording the order.
    if (!paid && product.status !== 'available') return { error: `${product.name} is not available to order yet.` };
    const variant = (product.variants || []).find((v) => v.weight.toLowerCase() === w.weight.toLowerCase());
    if (!variant) return { error: `${product.name} is not sold in ${w.weight || 'that size'}.` };
    if (!Number.isInteger(w.quantity) || w.quantity < 1 || w.quantity > 100) return { error: 'Invalid quantity.' };
    items.push({ name: product.name, weight: variant.weight, price: variant.price, quantity: w.quantity });
  }
  return { items, total: items.reduce((sum, i) => sum + i.price * i.quantity, 0) };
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

// What the cart shows: item total, coupon discount, delivery and the amount to pay.
exports.quoteCart = async (req, res) => {
  try {
    const priced = await priceCart(req.body.cartItems);
    if (priced.error) return res.status(400).json({ message: priced.error });
    res.json(await buildBill(priced.total, { couponCode: req.body.couponCode, user: req.user }));
  } catch (error) {
    console.error('Error pricing cart:', error.message);
    res.status(500).json({ message: 'Could not work out your total. Please try again.' });
  }
};

exports.createOrder = async (req, res) => {
  try {
    const priced = await priceCart(req.body.cartItems);
    if (priced.error) {
      return res.status(400).json({ message: priced.error });
    }
    const bill = await buildBill(priced.total, { couponCode: req.body.couponCode, user: req.user });
    if (bill.couponError) {
      return res.status(400).json({ message: bill.couponError, couponError: true });
    }

    const { instance, keyId } = getRazorpayInstance();
    const order = await instance.orders.create({
      amount: Math.round(bill.total * 100), // INR -> paise
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
      // Kept on the payment itself, which only this server can write. The bill agreed here is
      // the one recorded after payment, even if the coupon is changed or runs out in between.
      notes: { coupon: bill.coupon?.code || '', discount: String(bill.discount), delivery: String(bill.delivery) }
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
      const priced = await priceCart(cartItems, { paid: true });
      if (priced.error || !shippingIsValid(shipping)) {
        return res.status(400).json({ message: 'Order details are incomplete. Please contact support with your payment ID.' });
      }

      // 1. Fetch order details to get transaction amount (converted to INR)
      const orderDetails = await instance.orders.fetch(razorpay_order_id);
      const amountInRupees = (orderDetails.amount || 0) / 100;
      const notes = orderDetails.notes || {};
      const discount = Number(notes.discount) || 0;
      const deliveryCharge = Number(notes.delivery) || 0;
      if (Math.round((priced.total - discount + deliveryCharge) * 100) !== orderDetails.amount) {
        console.error('[verifyPayment] Cart does not match paid amount', razorpay_order_id);
        return res.status(400).json({ message: 'Cart does not match the payment. Please contact support with your payment ID.' });
      }

      // 2. Save the verified order. With the unique razorpayOrderId index (applied by
      //    data/ensureOrderIndex.js) two simultaneous confirmations create only one order.
      let newOrder;
      try {
        newOrder = await Order.create({
          user: req.user ? req.user._id : null,
          ...shipping,
          items: priced.items,
          totalAmount: amountInRupees,
          ...(notes.coupon ? { couponCode: notes.coupon } : {}),
          discount,
          deliveryCharge,
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          status: 'Paid'
        });
      } catch (err) {
        if (err && err.code === 11000) {
          const already = await Order.findOne({ razorpayOrderId: razorpay_order_id });
          if (already) return res.json({ message: 'Payment verified successfully', orderId: already._id });
        }
        throw err;
      }

      // 3. Count the revenue only once the order exists (so it is counted once per payment).
      //    The order is already saved, so a stats hiccup must not fail the customer's payment.
      try {
        const today = new Date().toISOString().split('T')[0];
        await Stat.findOneAndUpdate(
          { date: today },
          { $inc: { revenue: amountInRupees } },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );
      } catch (err) {
        console.error('[verifyPayment] Revenue stat not updated for order', newOrder._id, err.message);
      }

      // 4. Send invoice confirmation email
      try {
        const emailService = require('../services/emailService');
        emailService.sendInBackground(emailService.sendOrderConfirmationEmail(newOrder), 'Order confirmation');
        emailService.sendInBackground(emailService.sendAdminNewOrderNotification(newOrder), 'Admin order alert');
      } catch (err) {
        console.error('Error triggering order confirmation email notification:', err);
      }

      return res.json({ message: 'Payment verified successfully', orderId: newOrder._id });
    } else {
      return res.status(400).json({ message: 'Invalid signature sent!' });
    }
  } catch (error) {
    console.error('Error verifying payment:', error.message);
    res.status(500).json({ message: 'Error verifying payment' });
  }
};

exports.createCodOrder = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Please login to continue' });
    }

    const priced = await priceCart(req.body.cartItems);
    const shipping = cleanShipping(req.body.shippingInfo);
    if (priced.error) {
      return res.status(400).json({ message: priced.error });
    }
    if (!shippingIsValid(shipping)) {
      return res.status(400).json({ message: 'Please fill in all delivery details.' });
    }
    const bill = await buildBill(priced.total, { couponCode: req.body.couponCode, user: req.user });
    if (bill.couponError) {
      return res.status(400).json({ message: bill.couponError, couponError: true });
    }

    const newOrder = await Order.create({
      user: req.user._id,
      ...shipping,
      items: priced.items,
      totalAmount: bill.total,
      ...(bill.coupon ? { couponCode: bill.coupon.code } : {}),
      discount: bill.discount,
      deliveryCharge: bill.delivery,
      // Unique per order (the field has a unique index)
      razorpayOrderId: `COD_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      razorpayPaymentId: `COD_PAY_${Date.now()}`,
      status: 'Pending (COD)'
    });

    try {
      const emailService = require('../services/emailService');
      emailService.sendInBackground(emailService.sendOrderConfirmationEmail(newOrder), 'Order confirmation');
      emailService.sendInBackground(emailService.sendAdminNewOrderNotification(newOrder), 'Admin order alert');
    } catch (err) {
      console.error('Error triggering COD order email notification:', err);
    }

    return res.json({ message: 'COD Order placed successfully!', orderId: newOrder._id });
  } catch (error) {
    console.error('Error placing COD order:', error);
    res.status(500).json({ message: 'Error creating COD order' });
  }
};
