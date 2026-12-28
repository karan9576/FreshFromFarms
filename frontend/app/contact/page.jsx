import ContactSection from '../../src/components/ContactSection';
import { pageSocial } from '../../src/lib/seo';

const title = 'Contact Us';
const description = 'Contact FreshFromFarms in Bhagalpur, Bihar: phone, WhatsApp, email and address. Ask about orders, bulk makhana or our raw fox nuts.';

export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/contact' }),
  alternates: { canonical: '/contact' },
};

export default function Page() {
  return <ContactSection page />;
}
