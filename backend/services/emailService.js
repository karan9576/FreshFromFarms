const { RETURN_POLICY } = require('../data/returnPolicy');
const axios = require('axios');
const nodemailer = require('nodemailer');

// Escape user-supplied values before putting them into email HTML
const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Sends one email through Brevo. Throws if it could not be sent, so callers
// never tell a customer "sent" when nothing went out.
class EmailError extends Error {}

const sendMailHelper = async (mailOptions) => {
  const senderEmail = process.env.SENDER_EMAIL || process.env.SMTP_USER || 'care@freshfromfarms.shop';
  const senderName = process.env.SENDER_NAME || 'FreshFromFarms';
  const cleanApiKey = process.env.BREVO_API_KEY ? process.env.BREVO_API_KEY.trim() : null;

  if (!cleanApiKey) {
    console.error('❌ [Email] BREVO_API_KEY is missing; email not sent to', mailOptions.to);
    throw new EmailError('Email service is not configured.');
  }
  try {
    await axios.post(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: { name: senderName, email: senderEmail },
        to: [{ email: mailOptions.to }],
        ...(mailOptions.replyTo ? { replyTo: { email: mailOptions.replyTo } } : {}),
        subject: mailOptions.subject,
        htmlContent: mailOptions.html
      },
      { headers: { 'api-key': cleanApiKey, 'Content-Type': 'application/json' }, timeout: 8000 }
    );
    console.log(`⚡ Email sent via Brevo to: ${mailOptions.to}`);
  } catch (brevoErr) {
    console.error('❌ Brevo API email send error:', brevoErr.response?.data || brevoErr.message, '→', mailOptions.to);
    throw new EmailError('Email could not be sent.');
  }
};

// For emails that must not block the request (order receipts, welcome mail): log failures only.
// Send without making the customer wait. On Vercel, waitUntil keeps the
// function alive until the email has gone out after the response is sent.
const { waitUntil } = require('@vercel/functions');
exports.sendInBackground = (promise, label) => {
  const task = Promise.resolve(promise).catch((err) => console.error(`[Email] ${label} failed:`, err.message));
  try { waitUntil(task); } catch { /* not on Vercel: the promise still runs */ }
};
exports.EmailError = EmailError;

exports.sendSignupEmail = async (userEmail, displayName) => {
  const storeUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  
  const mailOptions = {
    to: userEmail,
    subject: `Account Registration Confirmation - ${displayName}`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
        <!-- Header -->
        <div style="text-align: center; margin-bottom: 25px;">
          <h1 style="color: #0c3823; font-size: 28px; font-weight: 800; margin: 0;">FreshFromFarms</h1>
          <p style="color: #cf5c36; font-size: 14px; font-weight: 700; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 1px;">Bihar's Finest Foxnuts</p>
        </div>

        <!-- Body -->
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 4px 10px rgba(12, 56, 35, 0.04); border: 1px solid #edf2ed;">
          <h2 style="color: #0c3823; font-size: 20px; font-weight: 700; margin-top: 0;">Welcome, ${esc(displayName)}!</h2>
          <p style="color: #2c3e50; font-size: 16px; line-height: 1.6; margin: 0 0 20px;">
            Thank you for signing up to FreshFromFarms! We source water-cultivated makhana (fox nuts) straight from the farms of Bihar.
          </p>
          <p style="color: #2c3e50; font-size: 16px; line-height: 1.6; margin: 0 0 25px;">
            Our first harvest is <strong>Raw Makhana</strong>: 100% foxnuts with nothing added. Eat it as it is, or roast it at home your way. Seasoned flavours are on their way.
          </p>

          <!-- Button -->
          <div style="text-align: center; margin-bottom: 10px;">
            <a href="${storeUrl}" style="background-color: #0c3823; color: #ffffff; text-decoration: none; padding: 12px 30px; border-radius: 8px; font-weight: 700; font-size: 16px; display: inline-block; box-shadow: 0 4px 12px rgba(12, 56, 35, 0.25);">
              Explore the Shop
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div style="text-align: center; margin-top: 25px; font-size: 12px; color: #7f8c8d;">
          <p style="margin: 0 0 5px;">© 2026 FreshFromFarms. All rights reserved.</p>
          <p style="margin: 0;">Bihar, India | Sustainable Water Cultivation</p>
        </div>
      </div>
    `
  };

  // Run asynchronously
  return sendMailHelper(mailOptions);
};

exports.sendOrderConfirmationEmail = async (order) => {
  const trackingUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/my-orders`;
  
  const itemsRows = order.items.map(item => `
    <tr style="border-bottom: 1px solid #edf2ed; font-size: 14px;">
      <td style="padding: 12px 8px; color: #2c3e50;">${esc(item.name)} (${esc(item.weight)})</td>
      <td style="padding: 12px 8px; text-align: center; color: #2c3e50;">${item.quantity}</td>
      <td style="padding: 12px 8px; text-align: right; color: #0c3823; font-weight: 600;">₹${item.price * item.quantity}</td>
    </tr>
  `).join('');

  const billRow = (label, amount) => `
    <tr style="font-size: 14px;">
      <td colspan="2" style="padding: 10px 8px 0; color: #7f8c8d;">${label}</td>
      <td style="padding: 10px 8px 0; text-align: right; color: #2c3e50;">${amount}</td>
    </tr>`;
  const billRows = [
    order.discount > 0 ? billRow(`Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ''}`, `-₹${order.discount}`) : '',
    billRow('Delivery', order.deliveryCharge > 0 ? `₹${order.deliveryCharge}` : 'Free')
  ].join('');

  const mailOptions = {
    to: order.email,
    subject: `Order Placed Successfully! - #${order._id.toString().substring(18).toUpperCase()}`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
        <!-- Header -->
        <div style="text-align: center; margin-bottom: 25px;">
          <h1 style="color: #0c3823; font-size: 28px; font-weight: 800; margin: 0;">FreshFromFarms</h1>
          <p style="color: #40916c; font-size: 14px; font-weight: 700; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 1px;">Order Invoice Confirmation</p>
        </div>

        <!-- Body -->
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 4px 10px rgba(12, 56, 35, 0.04); border: 1px solid #edf2ed;">
          <h2 style="color: #0c3823; font-size: 18px; font-weight: 700; margin-top: 0; border-bottom: 2px solid #edf2ed; padding-bottom: 10px;">Order Details</h2>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tbody>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Order ID:</td>
                <td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #2c3e50; font-size: 14px; text-align: right;">${order._id.toString().toUpperCase()}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Date Placed:</td>
                <td style="padding: 6px 0; color: #2c3e50; font-size: 14px; text-align: right;">${new Date(order.createdAt).toLocaleString()}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Transaction ID:</td>
                <td style="padding: 6px 0; font-family: monospace; color: #2c3e50; font-size: 13px; text-align: right;">${order.razorpayPaymentId}</td>
              </tr>
            </tbody>
          </table>

          <h3 style="color: #0c3823; font-size: 15px; font-weight: 700; margin-top: 0; margin-bottom: 10px;">Items Summary</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
              <tr style="border-bottom: 2px solid #edf2ed; font-size: 12px; color: #7f8c8d; text-transform: uppercase;">
                <th style="padding: 8px; text-align: left;">Product</th>
                <th style="padding: 8px; text-align: center;">Qty</th>
                <th style="padding: 8px; text-align: right;">Price</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRows}
              ${billRows}
              <tr>
                <td colspan="2" style="padding: 15px 8px 0; font-weight: 700; color: #2c3e50; font-size: 16px;">Total Paid:</td>
                <td style="padding: 15px 8px 0; font-weight: 800; color: #0c3823; font-size: 18px; text-align: right;">₹${order.totalAmount}</td>
              </tr>
            </tbody>
          </table>

          <!-- Shipping -->
          <h3 style="color: #0c3823; font-size: 15px; font-weight: 700; border-top: 1px solid #edf2ed; padding-top: 15px; margin-top: 15px; margin-bottom: 10px;">Delivery Coordinates</h3>
          <p style="color: #2c3e50; font-size: 14px; line-height: 1.5; margin: 0 0 25px;">
            <strong>Mobile Contact:</strong> ${esc(order.phone)}<br/>
            <strong>Address Line 1:</strong> ${esc(order.addressLine1)}<br/>
            ${order.addressLine2 ? `<strong>Address Line 2:</strong> ${esc(order.addressLine2)}<br/>` : ''}
            <strong>Location:</strong> ${esc(order.city)}, ${esc(order.state)} - <strong>${esc(order.pincode)}</strong>
          </p>

          <p style="color: #7f8c8d; font-size: 13px; line-height: 1.5; margin: 0 0 25px;"><strong>Please check your pack on delivery.</strong> ${RETURN_POLICY}</p>

          <!-- Button -->
          <div style="text-align: center; margin-bottom: 10px;">
            <a href="${trackingUrl}" style="background-color: #0c3823; color: #ffffff; text-decoration: none; padding: 12px 30px; border-radius: 8px; font-weight: 700; font-size: 15px; display: inline-block; box-shadow: 0 4px 12px rgba(12, 56, 35, 0.255);">
              Track Fulfillment Journey
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div style="text-align: center; margin-top: 25px; font-size: 12px; color: #7f8c8d;">
          <p style="margin: 0 0 5px;">© 2026 FreshFromFarms. All rights reserved.</p>
          <p style="margin: 0;">Bihar, India | Sustainable Water Cultivation</p>
        </div>
      </div>
    `
  };

  // Run asynchronously
  return sendMailHelper(mailOptions);
};

exports.sendAdminNewOrderNotification = async (order) => {
  let adminEmails = process.env.ADMIN_EMAIL || 'care@freshfromfarms.shop';
  if (adminEmails && !adminEmails.toLowerCase().includes('care@freshfromfarms.shop')) {
    adminEmails = `${adminEmails}, care@freshfromfarms.shop`;
  }

  const adminDashboardUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/admin`;
  
  const itemsRows = order.items.map(item => `
    <tr style="border-bottom: 1px solid #edf2ed; font-size: 14px;">
      <td style="padding: 12px 8px; color: #2c3e50;">${esc(item.name)} (${esc(item.weight)})</td>
      <td style="padding: 12px 8px; text-align: center; color: #2c3e50;">${item.quantity}</td>
    </tr>
  `).join('');

  const emailList = adminEmails.split(',').map(e => e.trim()).filter(Boolean);

  const sends = [];
  for (const recipient of emailList) {
    const mailOptions = {
      to: recipient,
      subject: `🚨 [Action Required] New Order Placed - #${order._id.toString().substring(18).toUpperCase()}`,
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
          <!-- Header -->
          <div style="text-align: center; margin-bottom: 25px;">
            <h1 style="color: #0c3823; font-size: 28px; font-weight: 800; margin: 0;">FreshFromFarms</h1>
            <p style="color: #d63031; font-size: 14px; font-weight: 700; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 1px;">Admin Notification</p>
          </div>

          <!-- Body -->
          <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 4px 10px rgba(12, 56, 35, 0.04); border: 1px solid #edf2ed;">
            <h2 style="color: #d63031; font-size: 18px; font-weight: 700; margin-top: 0; border-bottom: 2px solid #edf2ed; padding-bottom: 10px;">New Order to Pack & Ship</h2>
            <p style="color: #2c3e50; font-size: 15px; line-height: 1.6; margin: 15px 0;">
              A new payment has been successfully processed. Please fulfill this order as soon as possible.
            </p>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tbody>
                <tr>
                  <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Order ID:</td>
                  <td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #2c3e50; font-size: 14px; text-align: right;">${order._id.toString().toUpperCase()}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Buyer Email:</td>
                  <td style="padding: 6px 0; color: #2c3e50; font-size: 14px; text-align: right;">${esc(order.email)}</td>
                </tr>
              </tbody>
            </table>

            <h3 style="color: #0c3823; font-size: 15px; font-weight: 700; margin-top: 0; margin-bottom: 10px;">Items to Pack</h3>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <thead>
                <tr style="border-bottom: 2px solid #edf2ed; font-size: 12px; color: #7f8c8d; text-transform: uppercase;">
                  <th style="padding: 8px; text-align: left;">Product</th>
                  <th style="padding: 8px; text-align: center;">Qty</th>
                </tr>
              </thead>
              <tbody>
                ${itemsRows}
              </tbody>
            </table>

            <!-- Shipping Details -->
            <h3 style="color: #0c3823; font-size: 15px; font-weight: 700; border-top: 1px solid #edf2ed; padding-top: 15px; margin-top: 15px; margin-bottom: 10px;">Shipping Details</h3>
            <p style="color: #2c3e50; font-size: 14px; line-height: 1.5; margin: 0 0 25px;">
              <strong>Mobile Contact:</strong> ${esc(order.phone)}<br/>
              <strong>Address Line 1:</strong> ${esc(order.addressLine1)}<br/>
              ${order.addressLine2 ? `<strong>Address Line 2:</strong> ${esc(order.addressLine2)}<br/>` : ''}
              <strong>Location:</strong> ${esc(order.city)}, ${esc(order.state)} - <strong>${esc(order.pincode)}</strong>
            </p>

            <!-- Button -->
            <div style="text-align: center; margin-bottom: 10px;">
              <a href="${adminDashboardUrl}" style="background-color: #d63031; color: #ffffff; text-decoration: none; padding: 12px 30px; border-radius: 8px; font-weight: 700; font-size: 15px; display: inline-block; box-shadow: 0 4px 12px rgba(214, 48, 49, 0.25);">
                Manage Orders in Admin Panel
              </a>
            </div>
          </div>

          <!-- Footer -->
          <div style="text-align: center; margin-top: 25px; font-size: 12px; color: #7f8c8d;">
            <p style="margin: 0 0 5px;">© 2026 FreshFromFarms. All rights reserved.</p>
          </div>
        </div>
      `
    };
    sends.push(sendMailHelper(mailOptions));
  }
  const results = await Promise.allSettled(sends);
  if (results.every((r) => r.status === 'rejected')) throw new EmailError('Admin notification could not be sent.');
};

exports.sendVerificationEmail = async (userEmail, displayName, verificationCode) => {
  const mailOptions = {
    to: userEmail,
    subject: 'Verify Your Email Address - FreshFromFarms 🔑',
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
        <div style="text-align: center; margin-bottom: 25px;">
          <h1 style="color: #0c3823; font-size: 28px; font-weight: 800; margin: 0;">FreshFromFarms</h1>
          <p style="color: #cf5c36; font-size: 14px; font-weight: 700; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 1px;">Bihar's Finest Foxnuts</p>
        </div>

        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 4px 10px rgba(12, 56, 35, 0.04); border: 1px solid #edf2ed; text-align: center;">
          <h2 style="color: #0c3823; font-size: 20px; font-weight: 700; margin-top: 0;">Verify your email, ${esc(displayName)}!</h2>
          <p style="color: #2c3e50; font-size: 16px; line-height: 1.6; margin: 0 0 25px;">
            Thank you for starting your signup. Please use the verification code below to confirm your email and log in to your account.
          </p>

          <div style="background-color: rgba(12, 56, 35, 0.04); padding: 15px; border-radius: 8px; font-size: 32px; font-weight: 800; color: #0c3823; letter-spacing: 5px; margin: 20px auto; max-width: 200px; border: 1px solid rgba(12, 56, 35, 0.08); text-transform: uppercase;">
            ${verificationCode}
          </div>

          <p style="color: #7f8c8d; font-size: 13px; margin-top: 25px;">
            This code will expire in 1 hour. If you didn't request this code, you can safely ignore this email.
          </p>
        </div>

        <div style="text-align: center; margin-top: 25px; font-size: 12px; color: #7f8c8d;">
          <p style="margin: 0 0 5px;">© 2026 FreshFromFarms. All rights reserved.</p>
        </div>
      </div>
    `
  };

  return sendMailHelper(mailOptions);
};

// offer = { code, label, short } from the live coupon, or null when no code is on offer.
exports.sendNewsletterSignupEmail = async (userEmail, offer) => {
  const mailOptions = {
    to: userEmail,
    subject: offer ? `Your ${offer.short} code is here! 🍿 - FreshFromFarms` : 'Welcome to FreshFromFarms 🌱',
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
        <div style="text-align: center; margin-bottom: 25px;">
          <h1 style="color: #0c3823; font-size: 28px; font-weight: 800; margin: 0;">FreshFromFarms</h1>
          <p style="color: #cf5c36; font-size: 14px; font-weight: 700; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 1px;">Bihar's Finest Foxnuts</p>
        </div>

        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 4px 10px rgba(12, 56, 35, 0.04); border: 1px solid #edf2ed; text-align: center;">
          <h2 style="color: #0c3823; font-size: 20px; font-weight: 700; margin-top: 0;">Welcome to the Fresh Farm!</h2>
          <p style="color: #2c3e50; font-size: 16px; line-height: 1.6; margin: 0 0 25px;">
            Thank you for subscribing to our newsletter! ${offer ? `Enjoy ${esc(offer.label)}.` : 'We will write to you about new harvests, recipes and offers.'}
          </p>

          ${offer ? `<div style="background-color: rgba(207, 92, 54, 0.08); padding: 15px; border-radius: 8px; font-size: 24px; font-weight: 800; color: #cf5c36; letter-spacing: 2px; margin: 20px auto; max-width: 250px; border: 1px solid rgba(207, 92, 54, 0.15); text-transform: uppercase;">
            ${esc(offer.code)}
          </div>

          <p style="color: #7f8c8d; font-size: 13px; margin-top: 25px;">
            Enter this code in your cart before you pay.
          </p>` : ''}
        </div>

        <div style="text-align: center; margin-top: 25px; font-size: 12px; color: #7f8c8d;">
          <p style="margin: 0 0 5px;">© 2026 FreshFromFarms. All rights reserved.</p>
        </div>
      </div>
    `
  };

  return sendMailHelper(mailOptions);
};

exports.sendContactFormEmail = async (name, email, phone, message) => {
  const mailOptions = {
    to: process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.split(',')[0].trim() : 'care@freshfromfarms.shop',
    replyTo: email,
    subject: `New Contact Form Query from ${String(name).slice(0, 80)} 🔑`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
        <div style="text-align: center; margin-bottom: 25px;">
          <h1 style="color: #0c3823; font-size: 28px; font-weight: 800; margin: 0;">FreshFromFarms</h1>
          <p style="color: #cf5c36; font-size: 14px; font-weight: 700; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 1px;">Customer Inquiry</p>
        </div>

        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 4px 10px rgba(12, 56, 35, 0.04); border: 1px solid #edf2ed;">
          <h2 style="color: #0c3823; font-size: 18px; font-weight: 700; margin-top: 0; border-bottom: 2px solid #edf2ed; padding-bottom: 10px;">Inquiry Details</h2>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tbody>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px; width: 120px;">Customer Name:</td>
                <td style="padding: 6px 0; font-weight: 700; color: #2c3e50; font-size: 14px;">${esc(name)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Customer Email:</td>
                <td style="padding: 6px 0; color: #cf5c36; font-weight: 600; font-size: 14px;">${esc(email)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Customer Phone:</td>
                <td style="padding: 6px 0; color: #2c3e50; font-weight: 600; font-size: 14px;">${esc(phone)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #7f8c8d; font-size: 14px;">Received Date:</td>
                <td style="padding: 6px 0; color: #2c3e50; font-size: 14px;">${new Date().toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          <h3 style="color: #0c3823; font-size: 15px; font-weight: 700; margin-top: 20px; margin-bottom: 10px; border-top: 1px solid #edf2ed; padding-top: 15px;">Customer Message:</h3>
          <div style="background-color: #f9fbf9; padding: 15px; border-radius: 8px; border: 1px solid #edf2ed; color: #2c3e50; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">
            ${esc(message)}
          </div>
        </div>

        <div style="text-align: center; margin-top: 25px; font-size: 12px; color: #7f8c8d;">
          <p style="margin: 0 0 5px;">© 2026 FreshFromFarms. All rights reserved.</p>
        </div>
      </div>
    `
  };

  return sendMailHelper(mailOptions);
};

// Call back request from the website's voice agent (no customer email, so no replyTo)
exports.sendCallbackRequestEmail = async (name, phone, message) => {
  const mailOptions = {
    to: process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.split(',')[0].trim() : 'care@freshfromfarms.shop',
    subject: `Call back request: ${String(name).slice(0, 80)}, ${String(phone).slice(0, 20)}`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f9f7; padding: 30px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #e0eae0;">
        <h1 style="color: #0c3823; font-size: 24px; font-weight: 800; margin: 0 0 6px;">FreshFromFarms</h1>
        <p style="color: #cf5c36; font-size: 13px; font-weight: 700; margin: 0 0 20px; text-transform: uppercase; letter-spacing: 1px;">Call back request</p>
        <div style="background-color: #ffffff; padding: 24px; border-radius: 10px; border: 1px solid #edf2ed;">
          <p style="margin: 0 0 8px; font-size: 15px;"><strong>Name:</strong> ${esc(name)}</p>
          <p style="margin: 0 0 8px; font-size: 15px;"><strong>Phone:</strong> ${esc(phone)}</p>
          <p style="margin: 0 0 8px; font-size: 13px; color: #7f8c8d;">Received: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
          <div style="background-color: #f9fbf9; padding: 14px; border-radius: 8px; border: 1px solid #edf2ed; color: #2c3e50; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${esc(message)}</div>
        </div>
      </div>
    `
  };

  return sendMailHelper(mailOptions);
};

// Money arrived but there are no saved details to make an order from
exports.sendAdminUnmatchedPayment = async ({ paymentId, razorpayOrderId, amount }) => {
  const recipients = new Set(`${process.env.ADMIN_EMAIL || ''},care@freshfromfarms.shop`.toLowerCase().split(',').map((e) => e.trim()).filter(Boolean));
  await Promise.all([...recipients].map((to) => sendMailHelper({
    to,
    subject: `[Action Required] Payment ${paymentId} may have no order`,
    html: `<p>Razorpay received a payment of ₹${esc(amount)}, but the website has no delivery details for it.</p>
      <p>Payment ID: ${esc(paymentId)}<br>Razorpay order ID: ${esc(razorpayOrderId)}</p>
      <p>Check Admin &gt; Orders first. If the order is not there, find this payment in the Razorpay dashboard and contact the customer to confirm the order or refund it.</p>`
  })));
};
