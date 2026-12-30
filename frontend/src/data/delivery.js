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
// True when even the smallest order allowed (the minimum number of the cheapest pack on sale) has free delivery.
// Worked out from the live prices and minimum, so the wording changes back by itself if an admin changes either.
// False when either could not be loaded. The assistant's copy is in backend/services/pricing.js.
export const freeOnEveryOrder = (minOrder, products = []) => {
  const prices = products.filter((p) => p.available && !p.isFallback).flatMap((p) => p.variants.map((v) => v.price));
  return minOrder > 0 && prices.length > 0 && deliveryCharge(Math.min(...prices) * minOrder) === 0;
};
export const deliveryText = (alwaysFree) => (alwaysFree
  ? 'Delivery is free across India on every order.'
  : `Delivery is free across India on orders of ₹${FREE_DELIVERY_FROM} or more. Below that, delivery is ${DELIVERY_PERCENT}% of the order value.`);

export const grams = (weight) => parseFloat(weight) * (/kg$/i.test(weight) ? 1000 : 1);
// "4 packs of 250g cost ₹1,360, with free delivery": the cheapest way to buy exactly 1 kg of a product.
// Empty when it cannot be ordered, the price may be out of date, or it is below the minimum order.
export const oneKiloText = (product, minOrder) => {
  if (!product?.available || product.isFallback || !minOrder) return '';
  const [best] = product.variants
    .map((v) => ({ packs: 1000 / grams(v.weight), weight: v.weight, price: v.price }))
    .filter((v) => Number.isInteger(v.packs) && v.packs > 0 && v.packs >= minOrder)
    .sort((a, b) => a.packs * a.price - b.packs * b.price);
  if (!best) return '';
  const cost = best.packs * best.price;
  return `${best.packs === 1 ? `1 pack of ${best.weight} costs` : `${best.packs} packs of ${best.weight} cost`} ₹${cost.toLocaleString('en-IN')}${deliveryCharge(cost) === 0 ? ', with free delivery' : ''}`;
};
