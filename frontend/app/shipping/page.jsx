import PolicyPage from '../../src/components/PolicyPage';
import { pageSocial } from '../../src/lib/seo';
import { DELIVERY_PERCENT, FREE_DELIVERY_FROM, deliveryCharge } from '../../src/data/delivery';

const title = 'Shipping Policy';
const description = `FreshFromFarms delivers across India in 2 to 5 business days. Delivery is free on orders of ₹${FREE_DELIVERY_FROM} or more, and ${DELIVERY_PERCENT}% of the order value below that.`;

export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/shipping' }),
  alternates: { canonical: '/shipping' },
};

export default function Page() {
  return (
    <PolicyPage
      title={title}
      path="/shipping"
      intro="We deliver across India."
      sections={[
        {
          title: 'Delivery charge',
          points: [
            `Free on orders of ₹${FREE_DELIVERY_FROM} or more.`,
            `Below ₹${FREE_DELIVERY_FROM}, delivery is ${DELIVERY_PERCENT}% of the order value. For example, ₹${deliveryCharge(240)} on an order of ₹240.`,
            'The charge is worked out on the price before any coupon, and is shown in your cart before you pay.',
          ],
        },
        { title: 'Delivery time', points: ['Standard delivery takes 2 to 5 business days, depending on your location.'] },
        { title: 'Track your order', points: ['Open Track Orders on our website. Sign in, or enter the email address you used for the order.'] },
      ]}
      other={{ href: '/returns', label: 'Returns and Cancellation Policy' }}
    />
  );
}
