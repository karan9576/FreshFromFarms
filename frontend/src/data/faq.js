// Shared FAQ content: rendered on the homepage and emitted as FAQPage JSON-LD in app/layout.jsx.
// Keep both in sync by editing only this file.
import { DELIVERY_TEXT } from './delivery';
import { RETURNS_TEXT } from './returns';

export const faqs = [
  {
    q: 'What is Makhana (Foxnuts / Water Lily Seeds)?',
    a: 'Makhana (Foxnuts) are edible puffed seeds of the Euryale ferox water lily plant, cultivated natively in pristine water ponds across Bihar, India. They are rich in protein, fiber, calcium, and antioxidants with a low glycemic index.'
  },
  {
    q: 'Why buy Makhana directly from FreshFromFarms?',
    a: 'FreshFromFarms sources 100% natural, water-cultivated Makhana directly from Bihar water farms. It is sold raw, with no oil, salt or preservatives added, so you can eat it as it is or roast it at home your way.'
  },
  {
    q: 'Are FreshFromFarms Makhana products FSSAI certified?',
    a: 'Yes, FreshFromFarms operates under strict FSSAI food safety regulations (FSSAI Licence No: 20426121001137) and GST compliance (GSTIN: 10ACJFA8885A1ZL).'
  },
  {
    q: 'What are the delivery times and shipping fees?',
    a: `${DELIVERY_TEXT} Standard delivery takes 2 to 5 business days depending on location.`
  },
  {
    q: 'Can I return or cancel my order?',
    a: RETURNS_TEXT
  }
];
