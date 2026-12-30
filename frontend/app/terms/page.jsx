import PolicyPage from '../../src/components/PolicyPage';
import { pageSocial } from '../../src/lib/seo';
import { fetchCatalog } from '../../src/lib/catalog';
import { fetchMinOrder } from '../../src/lib/settings';
import { GRIEVANCE_SECTION } from '../../src/data/policies';
import { deliveryText, DELIVERY_TIME_TEXT, freeOnEveryOrder, minOrderText } from '../../src/data/delivery';
import { RETURNS_TEXT } from '../../src/data/returns';

const title = 'Terms of Use';
const description = 'The terms for buying from FreshFromFarms: orders, prices, payment, delivery, coupons, returns and complaints.';

export const revalidate = 60; // the minimum order follows the admin panel
export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/terms' }),
  alternates: { canonical: '/terms' },
};

export default async function Page() {
  const [minOrder, products] = await Promise.all([fetchMinOrder(), fetchCatalog()]);
  return (
    <PolicyPage
      title={title}
      path="/terms"
      updated="30 December 2026"
      intro="These terms apply when you use www.freshfromfarms.shop or order from it. By placing an order you agree to them."
      sections={[
        {
          title: 'Who we are',
          points: [
            'FreshFromFarms products are manufactured and packed by Fresh From Farms and marketed by Ask E Mart, both at the address at the end of this page.',
            'FSSAI registration: 20426121001137. GSTIN: 10ACJFA8885A1ZL.',
          ],
        },
        {
          title: 'Orders',
          points: [
            'You must be 18 or older to order, or have a parent or guardian order for you.',
            'Please give a correct email address, phone number and delivery address. We use them to deliver your order.',
            'Your order is confirmed when your payment succeeds and you receive our confirmation.',
            'If we cannot supply an order you have paid for, we will tell you and refund the full amount.',
          ],
        },
        {
          title: 'Prices and payment',
          points: [
            ...(minOrder > 1 ? [`${minOrderText(minOrder)} This applies to orders on this website.`] : []),
            'Prices are in Indian rupees. The cart shows the item price, any discount, the delivery charge and the total before you pay.',
            'We may change prices at any time. A change does not affect an order you have already paid for.',
            'Payments are handled by Razorpay. If money leaves your account but you get no order confirmation, contact us with the payment reference and we will check it.',
          ],
        },
        {
          title: 'Coupons',
          points: [
            'Each coupon has its own rules, such as a minimum order, an end date or one use per customer. The cart tells you if a coupon does not apply.',
            'Only one coupon can be used on an order. Coupons cannot be exchanged for cash.',
          ],
        },
        { title: 'Delivery', points: [`${deliveryText(freeOnEveryOrder(minOrder, products))} ${DELIVERY_TIME_TEXT}`] },
        { title: 'Returns and cancellations', points: [RETURNS_TEXT] },
        {
          title: 'Product and health information',
          points: [
            'Our makhana is packed in a facility that also handles nuts and seeds, and may contain traces. Please read the pack label if you have an allergy.',
            'Nutrition figures are approximate. Nothing on this website is medical advice.',
            'Pack design and colour may differ slightly from the photos.',
          ],
        },
        {
          title: 'Using the website',
          points: [
            'Keep your password private and tell us if you think someone else has used your account.',
            'Do not misuse the website, for example by placing false orders, attacking it or copying its content for business use without our permission.',
            'Our name, logo, photos and text belong to us or to the people who let us use them.',
            'The chat and voice assistant is an AI and can make mistakes. If it says something different from these pages, these pages apply.',
          ],
        },
        {
          title: 'Your legal rights',
          points: [
            'Nothing in these terms takes away the rights you have under Indian consumer law.',
            'These terms follow the laws of India.',
            'We may update these terms. The version on this page when you order is the one that applies to that order.',
          ],
        },
        GRIEVANCE_SECTION,
      ]}
    />
  );
}
