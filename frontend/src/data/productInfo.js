// Extra product-page facts, copied from the printed pack (public/packs/raw-back.webp),
// except size and source, which the owner gave us.
// Keyed by the product's web address. Prices and pack sizes are NOT kept here: they come
// from the database, so an admin edit always reaches the page.
import { MAKHANA_SIZE, SOURCE_PLACE } from './company';
import { DELIVERY_TEXT, DELIVERY_TIME_TEXT, MIN_ORDER_TEXT } from './delivery';
import { RETURNS_TEXT } from './returns';

export const PRODUCT_INFO = {
  'raw-makhana': {
    fullName: 'Raw Phool Makhana (Fox Nuts)',
    intro: `Phool makhana, also called fox nuts or foxnuts, are the puffed seeds of the Euryale ferox water lily. Ours come from ${SOURCE_PLACE}, and are sold plain, with no salt, oil or seasoning added.`,
    facts: [
      ['Ingredients', '100% foxnuts (makhana)'],
      ['Size', MAKHANA_SIZE],
      ['Sourced from', SOURCE_PLACE],
      ['Allergens', 'Packed in a facility that also handles nuts, seeds and other tree nuts. May contain traces.'],
      ['Storage', 'Store in a cool, dry place away from direct sunlight. Once opened, move to an airtight container.'],
      ['Best before', '180 days from the date of packaging'],
      ['How to use', 'Ready to eat, or roast lightly in ghee or oil with your favourite spices.'],
      ['Country of origin', 'India'],
      ['Manufactured and packed by', 'Fresh From Farms, Sabour Road, Ranitalab, Bhagalpur, Bihar 813210'],
      ['Marketed by', 'Ask E Mart, Sabour Road, Ranitalab, Bhagalpur, Bihar 813210'],
    ],
    faqs: [
      { q: 'Are phool makhana and fox nuts the same thing?', a: 'Yes. Makhana, phool makhana and fox nuts are different names for the same food: the puffed seeds of the Euryale ferox water lily.' },
      { q: 'What size is this makhana?', a: `${MAKHANA_SIZE}. Suta is the traditional size unit, and one suta is about 3.2 mm.` },
      { q: 'How do I roast raw makhana at home?', a: 'Warm a little ghee or oil in a wide pan on low heat, add the makhana and stir until they turn crisp and snap when pressed. Then add salt or spices. Let them cool before storing.' },
      { q: 'How much protein is in raw makhana?', a: 'About 9.7 g of protein per 100 g, or roughly 2.4 g in a 25 g serving. The same serving has about 88 kcal. These are the approximate values printed on the pack.' },
      { q: 'How long does it stay fresh?', a: 'It is best before 180 days from the packaging date. After opening, keep it in an airtight container in a cool, dry place.' },
      { q: 'Is there a minimum order?', a: `Yes. ${MIN_ORDER_TEXT}` },
      { q: 'How long does delivery take?', a: `${DELIVERY_TIME_TEXT} ${DELIVERY_TEXT}` },
      { q: 'Can I return or cancel my order?', a: RETURNS_TEXT },
    ],
  },
};
