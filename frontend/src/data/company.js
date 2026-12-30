// Registration numbers and contact details shown on the site, in one place.
// FSSAI numbers that start with 2 are registrations, not licences.
export const FSSAI_NO = '20426121001137';
export const GSTIN = '10ACJFA8885A1ZL';
export const EMAIL = 'care.freshfromfarms@gmail.com';
export const PHONES = [
  { tel: '+919870415174', label: '+91 98704 15174' },
  { tel: '+919576600246', label: '+91 95766 00246' },
];
// Orders on WhatsApp go to this number. The assistant's copy is in backend/controllers/authController.js.
export const WHATSAPP = PHONES[1];
export const whatsappUrl = (text) => `https://wa.me/${WHATSAPP.tel.slice(1)}?text=${encodeURIComponent(text)}`;
// Where we buy our makhana, and its size (1 suta is about 3.175 mm).
export const SOURCE_PLACE = 'Manihari, in the Katihar district of Bihar';
export const MAKHANA_SIZE = '5 suta and above (about 16 mm or wider)';
// Profiles we run, used in the footer and in the data search engines read.
export const INSTAGRAM = 'https://www.instagram.com/freshfromfarms.shop/';
export const ADDRESS = 'Sabour Road, Ranitalab, Bhagalpur, Bihar 813210';
