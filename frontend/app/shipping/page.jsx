import PolicyPage from '../../src/components/PolicyPage';
import { pageSocial } from '../../src/lib/seo';
import { fetchMinOrder } from '../../src/lib/settings';
import { DELIVERY_PERCENT, FREE_DELIVERY_FROM, deliveryCharge, DELIVERY_TIME_TEXT, minOrderText } from '../../src/data/delivery';

const title = 'Shipping Policy';
const description = `FreshFromFarms delivers across India. Dispatch in 1 to 2 business days, then 2 to 5 to reach you. Free on orders of ₹${FREE_DELIVERY_FROM} or more, and ${DELIVERY_PERCENT}% of the order value below that.`;

export const revalidate = 60; // the minimum order follows the admin panel
export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/shipping' }),
  alternates: { canonical: '/shipping' },
};

export default async function Page() {
  const minOrder = await fetchMinOrder();
  return (
    <PolicyPage
      title={title}
      path="/shipping"
      updated="29 December 2026"
      intro="We deliver across India."
      sections={[
        ...(minOrder > 1 ? [{ title: 'Minimum order', points: [minOrderText(minOrder)] }] : []),
        {
          title: 'Delivery charge',
          points: [
            `Free on orders of ₹${FREE_DELIVERY_FROM} or more.`,
            `Below ₹${FREE_DELIVERY_FROM}, delivery is ${DELIVERY_PERCENT}% of the order value. For example, ₹${deliveryCharge(400)} on an order of ₹400.`,
            'The charge is worked out on the price before any coupon, and is shown in your cart before you pay.',
          ],
        },
        { title: 'Delivery time', points: [DELIVERY_TIME_TEXT] },
        { title: 'Track your order', points: ['Open Track Orders on our website. Sign in, or enter your order ID and the email address you used for the order. Both are in your confirmation email.'] },
      ]}
    />
  );
}
