// Delivery rule shown on the site. The amount charged is worked out on the server
// (backend/services/pricing.js). Keep both in step.
export const FREE_DELIVERY_FROM = 499;
export const DELIVERY_PERCENT = 5;
export const deliveryCharge = (subtotal) => (subtotal >= FREE_DELIVERY_FROM ? 0 : Math.round(subtotal * DELIVERY_PERCENT / 100));
export const DELIVERY_TEXT = `Delivery is free across India on orders of ₹${FREE_DELIVERY_FROM} or more. Below that, delivery is ${DELIVERY_PERCENT}% of the order value.`;
