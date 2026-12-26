import Script from 'next/script';
import '../src/styles/index.css';
import '../src/App.css';
import '../src/styles/theme.css';

import AppShell from '../src/components/AppShell';
import { fetchOffer } from '../src/lib/offer';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.freshfromfarms.shop'),
  title: {
    default: 'FreshFromFarms | Premium Organic Makhana & Water Lily Seeds',
    template: '%s | FreshFromFarms'
  },
  description: 'Buy 100% natural, water-cultivated organic Makhana (Indian Foxnuts / Water Lily Seeds) directly from pristine farms of Bihar. Raw, preservative-free fox nuts with nothing added.',
  keywords: [
    'Makhana',
    'Organic Makhana',
    'Indian Foxnuts',
    'Water Lily Seeds',
    'Raw Makhana',
    'Salted Makhana',
    'Flavoured Makhana',
    'Peri Peri Makhana',
    'Bihar Foxnuts',
    'Healthy Snacking',
    'FreshFromFarms'
  ],
  authors: [{ name: 'FreshFromFarms' }],
  creator: 'FreshFromFarms',
  publisher: 'FreshFromFarms',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: '/makhana_favicon.png',
    shortcut: '/makhana_favicon.png',
    apple: '/makhana_favicon.png',
  },
  openGraph: {
    title: 'FreshFromFarms | Premium Organic Makhana & Water Lily Seeds',
    description: '100% Natural, Water-cultivated organic Makhana (Foxnuts) direct from Bihar water farms. Raw and preservative-free.',
    siteName: 'FreshFromFarms',
    images: [
      {
        url: '/hero_image.png',
        width: 1200,
        height: 630,
        alt: 'FreshFromFarms Organic Makhana Collection',
      },
    ],
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FreshFromFarms | Premium Organic Makhana',
    description: '100% Natural organic water-cultivated Makhana (Foxnuts) direct from Bihar farms.',
    images: ['/hero_image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport = {
  themeColor: '#e9efcf',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }) {
  const offer = await fetchOffer();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID || 'G-RJD0MW8LK9'}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${process.env.NEXT_PUBLIC_GA_ID || 'G-RJD0MW8LK9'}', {
              page_path: window.location.pathname,
            });
          `}
        </Script>
      </head>
      <body>
        <AppShell offer={offer}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
