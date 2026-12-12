'use client';

import React from 'react';

const announcements = [
  '🚚 Free Shipping on Orders Above ₹499',
  '🎉 Get 10% OFF on Your First Order',
  '🌱 100% Natural | No Preservatives',
  '⭐ Rated 4.8/5 by 10,000+ Customers'
];

export default function AnnouncementBar() {
  const items = [...announcements, ...announcements, ...announcements, ...announcements];
  return (
    <div className="announcement-bar" role="region" aria-label="Announcements">
      <div className="announce-track">
        {items.map((text, i) => (
          <span key={i} aria-hidden={i >= announcements.length}>{text}</span>
        ))}
      </div>
    </div>
  );
}
