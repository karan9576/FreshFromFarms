import PolicyPage from '../../src/components/PolicyPage';
import { pageSocial } from '../../src/lib/seo';
import { GRIEVANCE_SECTION } from '../../src/data/policies';

const title = 'Privacy Policy';
const description = 'What personal information FreshFromFarms collects, why we use it, who we share it with, and how to see, correct or delete it.';

export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/privacy' }),
  alternates: { canonical: '/privacy' },
};

// Keep this in step with what the site really does: any new service that receives
// customer data must be added under "Who we share it with".
export default function Page() {
  return (
    <PolicyPage
      title={title}
      path="/privacy"
      updated="30 December 2026"
      intro="This page explains what information we collect when you use our website, why we need it, and the choices you have. We do not sell your personal information."
      sections={[
        {
          title: 'What we collect',
          points: [
            'Orders: your email address, phone number, delivery address, the items you bought and the payment reference.',
            'Account: your name, email address and password. The password is stored in a scrambled (hashed) form that we cannot read. If you sign in with Google, we receive your name, email address and profile picture from Google.',
            'Messages: what you send through the contact form, a call back request or the newsletter form.',
            'Reviews: the stars, words and name you give when you review a product. If we approve the review, these are shown on the product page to everyone, with the date. Your email address and order are not shown.',
            'WhatsApp: if you order or ask a question there, your phone number and what you send us.',
            'Chat and voice assistant: what you type or say to it.',
            'Technical information: your IP address, which we use to block misuse and count visits, and usage information from Google Analytics and the Meta Pixel, such as the pages you open and your device type.',
            'Shopping activity: the products you view or add to your cart, when you start to pay, and the order number, items and amount of a paid order. We send these to Google Analytics and, through the Meta Pixel, to Meta. We do not include your name, phone number, email or address.',
            'Visit counts: the pages opened, the type of device and the kind of website visitors came from, such as Google. We keep these only as daily totals, without your name or IP address.',
          ],
        },
        {
          title: 'What we do not collect',
          points: ['We never see or store your card number, CVV, UPI PIN or bank password. You enter payment details with Razorpay, not with us.'],
        },
        {
          title: 'Why we use it',
          points: [
            'To take payment, pack and deliver your order, and send you order emails.',
            'To run your account and let you track orders.',
            'To answer your questions and complaints.',
            'To apply coupon rules, such as one use per customer, and to prevent fraud and misuse.',
            'To send offers, if you signed up for them.',
            'To understand how the website is used and improve it.',
            'To see which advertisements lead to orders, and to show our advertisements on Google, Facebook and Instagram.',
            'To keep the tax and business records the law requires.',
          ],
        },
        {
          title: 'Who we share it with',
          points: [
            'Razorpay, to process your payment.',
            'Delivery partners, who need your name or order details, phone number and address to deliver.',
            'Brevo, which sends our emails.',
            'Google, for sign-in, website analytics, fonts and the chat and voice assistant.',
            'Meta (Facebook and Instagram), through the Meta Pixel, for measuring and showing advertisements.',
            'WhatsApp (Meta), if you choose to message us there.',
            'Vercel and MongoDB, which host our website and database.',
            'A postal PIN code service, which receives only the PIN code you type so we can fill in your city and state.',
            'Government authorities, where the law requires it.',
            'Some of these companies may store or process information outside India.',
          ],
        },
        {
          title: 'Chat and voice assistant',
          points: [
            'The assistant is an AI, not a person. It runs on Google services.',
            'Your messages are sent to Google to prepare a reply. If you are signed in, your email address and the details of your recent orders are sent too, so it can answer questions about them.',
            'On a voice call, your speech is turned into text by Google or by your browser’s own speech service. The microphone is used only after you start a call and allow it.',
            'We do not save chats or voice recordings in our database. Google may keep them under its own terms and may use them to improve its services.',
            'Please do not share payment details, passwords or other sensitive information with the assistant.',
          ],
        },
        {
          title: 'Cookies and browser storage',
          points: [
            'Your browser stores your cart and, if you sign in, your login, so they are still there when you come back.',
            'Google Analytics uses cookies to count visits, and the Meta Pixel uses cookies to link visits and orders to our advertisements. You can block or delete cookies in your browser settings, and the shop will still work.',
          ],
        },
        {
          title: 'How long we keep it',
          points: [
            'When you start a payment we save the items and delivery details, so your order is not lost if your browser closes. This copy is deleted after 7 days, even if you do not pay.',
            'Order records are kept for as long as tax and other laws require.',
            'Account details are kept until you ask us to delete your account.',
            'Messages are kept for as long as we need them to help you.',
            'Reviews are kept until you ask us to remove them, or we take them down.',
          ],
        },
        {
          title: 'Your choices',
          points: [
            'You can ask us for a copy of your information, or ask us to correct or delete it.',
            'You can stop offer emails or withdraw your consent at any time.',
            'Email us from the address you used on our website, so we can confirm it is you. We may need to keep some order records where the law requires it.',
          ],
        },
        { title: 'Children', points: ['Our shop is meant for adults. If you are under 18, please ask a parent or guardian to order for you.'] },
        {
          title: 'Security and changes',
          points: [
            'Our website uses an encrypted connection, and only our team can open order details. No website can promise complete security.',
            'If we change this policy, we will update this page and the date below.',
          ],
        },
        GRIEVANCE_SECTION,
      ]}
    />
  );
}
