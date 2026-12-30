// Shared FAQ content: rendered on the homepage and emitted as FAQPage JSON-LD in app/layout.jsx.
// Keep both in sync by editing only this file.
import { FSSAI_NO, GSTIN, MAKHANA_SIZE, SOURCE_PLACE } from './company';
import { deliveryText, DELIVERY_TIME_TEXT, minOrderText } from './delivery';
import { RETURNS_TEXT } from './returns';

// minOrder: the smallest order in packs, from Admin > Settings. alwaysFree: see freeOnEveryOrder in delivery.js.
export const getFaqs = (minOrder, alwaysFree) => [
  {
    q: 'What is Makhana (Foxnuts / Water Lily Seeds)?',
    a: 'Makhana (Foxnuts) are edible puffed seeds of the Euryale ferox water lily plant, cultivated natively in pristine water ponds across Bihar, India. Our raw makhana has about 9.7 g of protein and 0.1 g of fat per 100 g.'
  },
  {
    q: 'Why buy Makhana directly from FreshFromFarms?',
    a: `We buy our makhana from ${SOURCE_PLACE}, and pack it in Bhagalpur. The size is ${MAKHANA_SIZE}. It is sold raw, with no oil, salt or preservatives added, so you can eat it as it is or roast it at home your way.`
  },
  {
    q: 'Is FreshFromFarms registered with FSSAI?',
    a: `Yes. Our FSSAI registration number is ${FSSAI_NO} and our GSTIN is ${GSTIN}.`
  },
  ...(minOrder > 1 ? [{
    q: 'Is there a minimum order?',
    a: `Yes. ${minOrderText(minOrder)}`
  }] : []),
  {
    q: 'What are the delivery times and shipping fees?',
    a: `${deliveryText(alwaysFree)} ${DELIVERY_TIME_TEXT}`
  },
  {
    q: 'Can I return or cancel my order?',
    a: RETURNS_TEXT
  }
];
