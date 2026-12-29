import Script from 'next/script';
import { Anton, Instrument_Serif, Plus_Jakarta_Sans } from 'next/font/google';
import '../src/styles/index.css';
import '../src/App.css';
import '../src/styles/theme.css';

import AppShell from '../src/components/AppShell';
import { fetchCatalog } from '../src/lib/catalog';
import { fetchOffer } from '../src/lib/offer';
import { fetchMinOrder } from '../src/lib/settings';

// Served from the shop's own address, so the page doesn't wait for Google's font server.
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], display: 'swap', preload: false, variable: '--font-serif' });
const poster = Anton({ subsets: ['latin'], weight: '400', display: 'swap', variable: '--font-poster' });

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.freshfromfarms.shop'),
  title: {
    default: 'FreshFromFarms | Premium Raw Makhana & Water Lily Seeds',
    template: '%s | FreshFromFarms'
  },
  description: 'Buy 100% natural, water-cultivated Makhana (Indian Foxnuts / Water Lily Seeds) from Manihari, Bihar. Raw, preservative-free fox nuts with nothing added.',
  keywords: [
    'Makhana',
    'Raw Makhana',
    'Indian Foxnuts',
    'Water Lily Seeds',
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
    title: 'FreshFromFarms | Premium Raw Makhana & Water Lily Seeds',
    description: '100% Natural, Water-cultivated Makhana (Foxnuts) from Manihari, Bihar. Raw and preservative-free.',
    siteName: 'FreshFromFarms',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'FreshFromFarms raw makhana pack',
      },
    ],
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FreshFromFarms | Premium Raw Makhana',
    description: '100% Natural water-cultivated Makhana (Foxnuts) from Manihari, Bihar.',
    images: ['/og-image.jpg'],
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
  const [offer, products, minOrder] = await Promise.all([fetchOffer(), fetchCatalog(), fetchMinOrder()]);
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${poster.variable}`}>
      <head>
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
        <AppShell offer={offer} products={products} minOrder={minOrder}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
