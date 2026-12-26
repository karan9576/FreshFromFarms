import { Suspense } from 'react';
import LoginClientWrapper from '../../src/components/LoginClientWrapper';
import { pageSocial } from '../../src/lib/seo';

const title = 'Sign In / Register';
const description = 'Log in or sign up to your FreshFromFarms account to track orders, manage addresses, and access exclusive organic Makhana harvest offers.';

export const metadata = {
  title,
  description,
  // Nothing here for searchers: keep it out of Google, but let its links be followed.
  robots: { index: false, follow: true },
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/login' }),
};

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="dashboard-container" style={{ textAlign: 'center', paddingTop: '150px' }}>
        <div className="spinner"></div>
      </div>
    }>
      <LoginClientWrapper />
    </Suspense>
  );
}
