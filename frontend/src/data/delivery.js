// Delivery rule shown on the site. The amount charged is worked out on the server
// (backend/services/pricing.js). Keep both in step.
// The smallest order comes from Admin > Settings (src/lib/settings.js).
// Empty when there is no minimum (1 pack).
export const minOrderText = (packs) => (packs > 1 ? `The minimum order is ${packs} packs, in any mix of sizes.` : '');
export const FREE_DELIVERY_FROM = 499;
export const DELIVERY_PERCENT = 5;
export const deliveryCharge = (subtotal) => (subtotal >= FREE_DELIVERY_FROM ? 0 : Math.round(subtotal * DELIVERY_PERCENT / 100));
// Working time to pack and hand over an order, then the courier's time. Used in the text below and in
// the Google product data. The assistant's copy is in backend/controllers/authController.js.
export const DISPATCH_DAYS = [1, 2];
export const TRANSIT_DAYS = [2, 5];
export const DELIVERY_TIME_TEXT = `We dispatch orders within ${DISPATCH_DAYS[0]} to ${DISPATCH_DAYS[1]} business days. Delivery then takes ${TRANSIT_DAYS[0]} to ${TRANSIT_DAYS[1]} business days, depending on your location.`;
export const DELIVERY_TEXT = `Delivery is free across India on orders of ₹${FREE_DELIVERY_FROM} or more. Below that, delivery is ${DELIVERY_PERCENT}% of the order value.`;
