const Razorpay = require('razorpay');
const crypto = require('crypto');
const Stat = require('../models/Stat');
const { dayKey } = require('../utils/day');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Checkout = require('../models/Checkout');
const { buildBill } = require('../services/pricing');
const { getMinOrderPacks } = require('../services/settings');
const couponHold = require('../services/couponHold');

const CHECKOUT_KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const RECEIPT_PREFIX = 'receipt_'; // marks Razorpay orders made by this store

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
    items.push({ product: product._id, name: product.name, weight: variant.weight, price: variant.price, quantity: w.quantity });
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

// The refusal for an order that is too small (with the number, so an open cart can update), or null. Only checked before paying, so a paid order is never refused.
const tooFewPacks = async (items) => {
  const minimum = await getMinOrderPacks();
  const missing = minimum - items.reduce((sum, i) => sum + i.quantity, 0);
  return missing > 0 ? { message: `The minimum order is ${minimum} packs. Please add ${missing} more.`, minOrderPacks: minimum } : null;
};

// What the cart shows: item total, coupon discount, delivery and the amount to pay.
exports.quoteCart = async (req, res) => {
  try {
    const priced = await priceCart(req.body.cartItems);
    if (priced.error) return res.status(400).json({ message: priced.error });
    const [{ rules, ...bill }, minOrderPacks] = await Promise.all([
      buildBill(priced.total, { couponCode: req.body.couponCode, user: req.user }),
      getMinOrderPacks()
    ]);
    res.json({ ...bill, minOrderPacks });
  } catch (error) {
    console.error('Error pricing cart:', error.message);
    res.status(500).json({ message: 'Could not work out your total. Please try again.' });
  }
};

exports.createOrder = async (req, res) => {
  let holdToken = null;
  try {
    const priced = await priceCart(req.body.cartItems);
    if (priced.error) {
      return res.status(400).json({ message: priced.error });
    }
    // Checked before paying: the same details are required to record the order afterwards.
    const shipping = req.body.shippingInfo ? cleanShipping(req.body.shippingInfo) : undefined;
    if (shipping && !shippingIsValid(shipping)) {
      return res.status(400).json({ message: 'Please check your email, mobile number, PIN code and address.' });
    }
    const bill = await buildBill(priced.total, { couponCode: req.body.couponCode, user: req.user });
    if (bill.couponError) {
      return res.status(400).json({ message: bill.couponError, couponError: true });
    }

    const { instance, keyId } = getRazorpayInstance();
    const reply = (order) => res.json({ ...order, items: priced.items, key: keyId, timeout: couponHold.PAY_WINDOW_SEC });

    const cartKey = crypto.createHash('sha256').update(JSON.stringify([priced.items, bill.total])).digest('hex');
    const hold = await couponHold.acquire({ coupon: bill.rules, user: req.user, cartKey });
    if (hold.error) {
      return res.status(400).json({ message: hold.error, couponError: true });
    }
    if (hold.reuseOrderId) {
      // Razorpay accepts one successful payment per order, so sharing it gives one discount.
      const open = await instance.orders.fetch(hold.reuseOrderId);
      if (open.status === 'paid') {
        // Already paid, but the confirmation never reached us (lost connection, closed tab).
        // Record it now instead of asking the customer to pay again.
        const { items = [] } = await instance.orders.fetchPayments(open.id);
        const payment = items.find((p) => p.status === 'captured');
        if (payment && shipping) {
          const result = await recordPaidOrder({ razorpayOrderId: open.id, razorpayPaymentId: payment.id, shipping, cartItems: req.body.cartItems, user: req.user, instance });
          if (result.orderId) return res.json({ alreadyPaid: true, ...result });
        }
        return res.status(400).json({ message: 'You have already paid for this cart. Please contact support so we can confirm your order.' });
      }
      const tooFew = await tooFewPacks(priced.items);
      if (tooFew) return res.status(400).json(tooFew);
      await couponHold.extend(open.id);
      if (shipping) await Checkout.updateOne({ _id: open.id }, { $set: { shipping } });
      return reply(open);
    }
    holdToken = hold.token || null;
    // After the already-paid check above: the minimum may have gone up since the customer paid.
    const tooFew = await tooFewPacks(priced.items);
    if (tooFew) {
      if (holdToken) await couponHold.release({ token: holdToken });
      return res.status(400).json(tooFew);
    }
    if (holdToken) {
      // An order saved while we were reserving counts too (it is saved before its hold is freed).
      const again = await buildBill(priced.total, { couponCode: req.body.couponCode, user: req.user });
      if (again.couponError) {
        await couponHold.release({ token: holdToken });
        return res.status(400).json({ message: again.couponError, couponError: true });
      }
    }

    const order = await instance.orders.create({
      amount: Math.round(bill.total * 100), // INR -> paise
      currency: 'INR',
      receipt: `${RECEIPT_PREFIX}${Date.now()}`,
      // A readable copy on the payment, and the fallback if the saved checkout is missing
      notes: { coupon: bill.coupon?.code || '', discount: String(bill.discount), delivery: String(bill.delivery) }
    });
    await Checkout.create({
      _id: order.id,
      user: req.user?._id,
      userEmail: req.user?.email,
      items: priced.items,
      shipping,
      discount: bill.discount,
      delivery: bill.delivery,
      total: bill.total,
      coupon: bill.rules ? {
        code: bill.rules.code,
        firstOrderOnly: bill.rules.firstOrderOnly,
        oncePerCustomer: bill.rules.oncePerCustomer,
        usageLimit: bill.rules.usageLimit
      } : undefined,
      expiresAt: new Date(Date.now() + CHECKOUT_KEEP_MS)
    });
    if (holdToken) await couponHold.attach(holdToken, order.id);
    reply(order);
  } catch (error) {
    if (holdToken) await couponHold.release({ token: holdToken });
    console.error('Error creating Razorpay order:', error?.error?.description || error.message);
    res.status(500).json({ message: 'Error creating payment order. Please try again.' });
  }
};

// The customer closed the payment window: free the coupon so they can change the cart and retry.
exports.releaseCheckout = async (req, res) => {
  const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
  try {
    // A paid order keeps its reservation: paying again with the same cart then records it.
    if (orderId && (await getRazorpayInstance().instance.orders.fetch(orderId))?.status !== 'paid') {
      await couponHold.closeWindow(orderId);
    }
  } catch (error) {
    console.error('[Coupons] Could not close a payment window:', error?.error?.description || error.message);
  }
  res.json({ ok: true });
};

// The bill for a paid Razorpay order: the one saved at the start of the payment or, for payments
// started before those were saved, the cart priced again and matched to the amount paid.
const paidBill = async (razorpayOrderId, cartItems, instance) => {
  const checkout = await Checkout.findById(razorpayOrderId).lean();
  if (checkout) {
    return { checkout, items: checkout.items, total: checkout.total, discount: checkout.discount, delivery: checkout.delivery, couponCode: checkout.coupon?.code };
  }
  const priced = await priceCart(cartItems, { paid: true });
  if (priced.error) return { error: 'Order details are incomplete. Please contact support with your payment ID.' };
  const paid = await instance.orders.fetch(razorpayOrderId);
  const notes = paid.notes || {};
  const discount = Number(notes.discount) || 0;
  const delivery = Number(notes.delivery) || 0;
  if (Math.round((priced.total - discount + delivery) * 100) !== paid.amount) {
    console.error('[verifyPayment] Cart does not match paid amount', razorpayOrderId);
    return { error: 'Cart does not match the payment. Please contact support with your payment ID.' };
  }
  return { items: priced.items, total: paid.amount / 100, discount, delivery, couponCode: notes.coupon || undefined };
};

// What the browser is told about a saved order: its number, what was paid and for what.
const saved = (order) => ({
  orderId: order._id,
  total: order.totalAmount,
  items: order.items.map(({ name, weight, price, quantity }) => ({ name, weight, price, quantity }))
});

// Saves the order for a payment that has gone through, once. Returns saved(order) or { error }.
const recordPaidOrder = async ({ razorpayOrderId, razorpayPaymentId, shipping, cartItems, user, instance }) => {
  // A payment can only create one order
  const existing = await Order.findOne({ razorpayOrderId: razorpayOrderId });
  if (existing) {
    return saved(existing);
  }

  if (!shippingIsValid(shipping)) {
    return { error: 'Order details are incomplete. Please contact support with your payment ID.' };
  }

  // 1. The bill this payment was for
  const bill = await paidBill(razorpayOrderId, cartItems, instance);
  if (bill.error) {
    return { error: bill.error };
  }
  const amountInRupees = bill.total;

  // 2. Save the verified order. With the unique razorpayOrderId index (applied by
  //    data/ensureOrderIndex.js) two simultaneous confirmations create only one order.
  let newOrder;
  try {
    newOrder = await Order.create({
      user: user?._id || bill.checkout?.user || null,
      ...shipping,
      items: bill.items,
      totalAmount: amountInRupees,
      ...(bill.couponCode ? { couponCode: bill.couponCode } : {}),
      discount: bill.discount,
      deliveryCharge: bill.delivery,
      razorpayOrderId,
      razorpayPaymentId,
      status: 'Paid'
    });
  } catch (err) {
    if (err && err.code === 11000) {
      const already = await Order.findOne({ razorpayOrderId: razorpayOrderId });
      if (already) return saved(already);
    }
    throw err;
  }

  // The order now counts as a use of the coupon, so its reservation can go.
  if (bill.checkout?.coupon?.code) {
    await couponHold.release({ orderId: razorpayOrderId });
    try {
      const note = await couponHold.overuseNote(newOrder, bill.checkout);
      if (note) await Order.updateOne({ _id: newOrder._id }, { $set: { couponNote: note } });
    } catch (err) {
      console.error('[verifyPayment] Coupon check failed for order', newOrder._id, err.message);
    }
  }

  // 3. Count the revenue only once the order exists (so it is counted once per payment).
  //    The order is already saved, so a stats hiccup must not fail the customer's payment.
  try {
    const today = dayKey();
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

  return saved(newOrder);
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
      const result = await recordPaidOrder({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        shipping: cleanShipping(shippingInfo),
        cartItems,
        user: req.user,
        instance
      });
      if (result.error) return res.status(400).json({ message: result.error });
      return res.json({ message: 'Payment verified successfully', ...result });
    } else {
      return res.status(400).json({ message: 'Invalid signature sent!' });
    }
  } catch (error) {
    console.error('Error verifying payment:', error.message);
    res.status(500).json({ message: 'Error verifying payment' });
  }
};

// Only Razorpay knows the webhook secret. The signature covers the exact bytes it sent, so
// req.body must still be the raw body here (see server.js).
exports.checkWebhookSignature = (req, res, next) => {
  const secret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    console.error('[Webhook] RAZORPAY_WEBHOOK_SECRET is not set');
    return res.status(503).json({ message: 'Webhook is not configured.' });
  }
  const given = Buffer.from(String(req.headers['x-razorpay-signature'] || ''));
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(Buffer.isBuffer(req.body) ? req.body : '').digest('hex'));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(400).json({ message: 'Invalid signature.' });
  }
  try {
    req.event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).json({ message: 'Invalid body.' });
  }
  next();
};

// Razorpay tells us an order was paid, even if the customer closed the browser before the
// confirmation. Repeats are safe: a payment can only create one order. Anything but a 2xx answer
// makes Razorpay retry for 24 hours and then switch the webhook off, so errors a retry
// cannot fix are answered with 200 and emailed to the shop instead.
exports.razorpayWebhook = async (req, res) => {
  const order = req.event?.payload?.order?.entity;
  const payment = req.event?.payload?.payment?.entity;
  if (req.event?.event !== 'order.paid' || !order?.id || !payment?.id) return res.json({ ok: true });
  try {
    const checkout = await Checkout.findById(order.id).lean();
    // Paid through this Razorpay account but not on this website (a payment link, for example)
    if (!checkout && !String(order.receipt || '').startsWith(RECEIPT_PREFIX)) return res.json({ ok: true });

    const result = checkout?.shipping
      ? await recordPaidOrder({ razorpayOrderId: order.id, razorpayPaymentId: payment.id, shipping: checkout.shipping })
      : { orderId: (await Order.exists({ razorpayOrderId: order.id }))?._id };
    if (!result.orderId) {
      console.error('[Webhook] Paid, but the order details are missing:', order.id, payment.id);
      const emailService = require('../services/emailService');
      emailService.sendInBackground(emailService.sendAdminUnmatchedPayment({ paymentId: payment.id, razorpayOrderId: order.id, amount: order.amount / 100 }), 'Unmatched payment alert');
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('[Webhook] Could not record a paid order:', order.id, error.message);
    res.status(500).json({ message: 'Could not record the order.' });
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
    const tooFew = await tooFewPacks(priced.items);
    if (tooFew) return res.status(400).json(tooFew);
    if (!shippingIsValid(shipping)) {
      return res.status(400).json({ message: 'Please fill in all delivery details.' });
    }
    // Unpaid orders would use up limited codes, so coupons are for online payment only.
    if (req.body.couponCode) {
      return res.status(400).json({ message: 'Coupons work with online payment only.', couponError: true });
    }
    const bill = await buildBill(priced.total);

    const newOrder = await Order.create({
      user: req.user._id,
      ...shipping,
      items: priced.items,
      totalAmount: bill.total,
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
