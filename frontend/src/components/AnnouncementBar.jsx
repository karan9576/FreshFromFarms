'use client';

import React from 'react';
import { FREE_DELIVERY_FROM } from '../data/delivery';

export default function AnnouncementBar({ offer }) {
  const announcements = [
    `🚚 Free Delivery on Orders of ₹${FREE_DELIVERY_FROM} or More`,
    ...(offer ? [`🎉 ${offer.label}: use code ${offer.code}`] : []),
    '🌱 100% Natural | No Preservatives',
    '🌾 Raw Makhana, Direct From Bihar'
  ];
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
