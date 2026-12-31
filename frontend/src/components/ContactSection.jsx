'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { ArrowRight, Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { getApiUrl } from '../utils/api';
import { ADDRESS, EMAIL, FSSAI_NO, GSTIN, PHONES } from '../data/company';

// Contact details and message form: on the home page, and as its own page at /contact.
export default function ContactSection({ page = false }) {
  const Heading = page ? 'h1' : 'h2';
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactName || !contactEmail || !contactMessage) return;
    setContactLoading(true);
    try {
      const res = await axios.post(`${getApiUrl()}/auth/contact`, {
        name: contactName, email: contactEmail, phone: contactPhone, message: contactMessage
      });
      alert(res.data.message || 'Thank you! Your message has been sent successfully. We will get back to you shortly.');
      setContactName(''); setContactEmail(''); setContactPhone(''); setContactMessage('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setContactLoading(false);
    }
  };

  return (
    <section className={`ff-section ff-contact ${page ? 'is-page' : ''}`} id="contact">
      <div className="ff-wrap ff-contact-grid">
        <div className="ff-contact-info">
          <span className="ff-eyebrow is-dark">Get in touch</span>
          <Heading className="ff-h2">We&apos;d love to <em>hear from you.</em></Heading>
          <p className="ff-lead">Questions about our makhana or an order? We&apos;re here to help. For large orders, use our <Link href="/bulk" prefetch={false}>bulk and gifting page</Link>.</p>

          <div className="ff-contact-cards">
            <div className="ff-ccard">
              <span className="ff-ccard-icon"><Phone size={18} /></span>
              <div>
                <h3>Call / WhatsApp</h3>
                {PHONES.map((p) => <a key={p.tel} href={`tel:${p.tel}`}>{p.label}</a>)}
              </div>
            </div>
            <div className="ff-ccard">
              <span className="ff-ccard-icon"><Mail size={18} /></span>
              <div>
                <h3>Email support</h3>
                <a href={`mailto:${EMAIL}`}>{EMAIL.split('@')[0]}@<wbr />{EMAIL.split('@')[1]}</a>
              </div>
            </div>
            {page && (
              <div className="ff-ccard is-wide">
                <span className="ff-ccard-icon"><MapPin size={18} /></span>
                <div>
                  <h3>Address</h3>
                  <p>{ADDRESS}</p>
                </div>
              </div>
            )}
            <div className="ff-ccard is-wide">
              <span className="ff-ccard-icon"><ShieldCheck size={18} /></span>
              <div>
                <h3>Compliance & registrations</h3>
                <div className="ff-reg"><img src="/fssai.webp" alt="FSSAI" width="80" height="80" loading="lazy" /> <span><strong>FSSAI Registration No:</strong> {FSSAI_NO}</span></div>
                <div className="ff-reg"><img src="/gst.webp" alt="GST" width="100" height="80" loading="lazy" /> <span><strong>GST Registration No:</strong> {GSTIN}</span></div>
              </div>
            </div>
          </div>
        </div>

        <div className="ff-form-card">
          <h2>Send a message</h2>
          <form onSubmit={handleContactSubmit}>
            <div className="ff-field-row">
              <div className="ff-field">
                <label htmlFor="contact-name">Full name</label>
                <input type="text" id="contact-name" placeholder="Your name" value={contactName} onChange={(e) => setContactName(e.target.value)} required disabled={contactLoading} />
              </div>
              <div className="ff-field">
                <label htmlFor="contact-email">Email</label>
                <input type="email" id="contact-email" placeholder="you@example.com" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required disabled={contactLoading} />
              </div>
            </div>
            <div className="ff-field">
              <label htmlFor="contact-phone">Phone (for a call back)</label>
              <input type="tel" id="contact-phone" placeholder="+91 99999 99999" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} disabled={contactLoading} />
              <span className="ff-hint"><Clock size={13} /> We respond to call back requests within 1 hour!</span>
            </div>
            <div className="ff-field">
              <label htmlFor="contact-message">Message</label>
              <textarea id="contact-message" rows="4" placeholder="How can we help you?" value={contactMessage} onChange={(e) => setContactMessage(e.target.value)} required disabled={contactLoading}></textarea>
            </div>
            <button type="submit" className="ff-btn ff-btn-primary ff-btn-block" disabled={contactLoading}>
              {contactLoading ? 'Sending…' : <>Send message <ArrowRight size={18} /></>}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
