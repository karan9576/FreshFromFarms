import PolicyPage from '../../src/components/PolicyPage';
import { pageSocial } from '../../src/lib/seo';
import { REPORT_HOURS } from '../../src/data/returns';

const title = 'Returns and Cancellation Policy';
const description = `FreshFromFarms does not accept returns or cancellations on food items. Damaged, wrong or expired packs are replaced free if reported within ${REPORT_HOURS} hours of delivery.`;

export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/returns' }),
  alternates: { canonical: '/returns' },
};

export default function Page() {
  return (
    <PolicyPage
      title={title}
      path="/returns"
      intro="Makhana is a food item. For safety and hygiene we cannot take packs back or sell them again, so please check your cart before you pay."
      sections={[
        { title: 'Returns', points: ['We do not accept returns, including unopened packs or a change of mind.'] },
        { title: 'Cancellations', points: ['An order cannot be cancelled once it is placed.'] },
        {
          title: 'Damaged, wrong or expired packs',
          points: [
            'We replace the pack free if it arrives damaged, is not what you ordered, or is past its best before date.',
            `Tell us within ${REPORT_HOURS} hours of delivery, by email or WhatsApp.`,
            'Send your order ID and a clear photo of the pack. For a wrong or expired pack, show the label or the date.',
            'We offer a replacement, not a refund.',
          ],
        },
        { title: 'Your legal rights', points: ['Nothing in this policy takes away the rights you have under Indian consumer law, including a refund where the law requires one.'] },
      ]}
      other={{ href: '/shipping', label: 'Shipping Policy' }}
    />
  );
}
