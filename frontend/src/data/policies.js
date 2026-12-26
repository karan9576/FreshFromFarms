// The policy pages, in one list: used by the footer, the "See also" line and the sitemap.
export const POLICIES = [
  { href: '/shipping', label: 'Shipping policy' },
  { href: '/returns', label: 'Returns policy' },
  { href: '/privacy', label: 'Privacy policy' },
  { href: '/terms', label: 'Terms of use' },
];

// Shown on the privacy and terms pages. Indian e-commerce rules ask for the officer's name:
// add it here and it appears on both pages.
export const GRIEVANCE_NAME = '';
export const GRIEVANCE_SECTION = {
  title: 'Complaints',
  points: [
    `${GRIEVANCE_NAME ? `Our Grievance Officer is ${GRIEVANCE_NAME}.` : 'Address your complaint to the Grievance Officer.'} Use the email, phone or postal address at the end of this page.`,
    'We confirm that we have received your complaint within 48 hours and resolve it within one month.',
    'You can also call the National Consumer Helpline on 1915.',
  ],
};
