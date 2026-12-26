import MyOrders from '../../src/views/MyOrders';
import { pageSocial } from '../../src/lib/seo';

const title = 'Track Orders & Delivery Status';
const description = 'Track your organic Makhana orders in real-time. Registered users and guests can verify order fulfillment, payment verification, and delivery timelines.';

export const metadata = {
  title,
  description,
  // Only useful to customers checking their own orders: keep it out of search results.
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/my-orders' }),
};

export default function MyOrdersPage() {
  return <MyOrders />;
}
