import './globals.css';

import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import type { AnalyticsConfig } from '@summoniq/signalsplash-client-sdk';
import { SignalSplashAnalyticsProvider } from '@/components/signalsplash-analytics-provider';
import { ThemePreferenceSync } from '@/components/theme-preference-sync';

const analyticsConfig: AnalyticsConfig = {
  appId: 'signalsplash',
  endpoint:
    process.env.NODE_ENV === 'production'
      ? 'https://api.signalsplash.com/api/events'
      : (process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT ?? ''),
  enabled: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== 'false',
  trackPageViews: true,
  trackWebVitals: true,
  respectDoNotTrack: true,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://signalsplash.com'),
  title: {
    default: 'SignalSplash — Analytics for Modern Teams',
    template: '%s | SignalSplash',
  },
  description:
    'Web, user, and product analytics in one seamless platform. Track everything that matters. Understand your users. Ship with confidence.',
  keywords: [
    'web analytics',
    'product analytics',
    'user analytics',
    'website tracking',
    'analytics platform',
    'user behavior',
    'conversion tracking',
    'real-time analytics',
    'privacy-friendly analytics',
    'modern analytics',
  ],
  openGraph: {
    title: 'SignalSplash — Analytics for Modern Teams',
    description:
      'Web, user, and product analytics in one seamless platform. Track everything that matters. Understand your users. Ship with confidence.',
    type: 'website',
    url: 'https://signalsplash.com',
    siteName: 'SignalSplash',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SignalSplash — Analytics for Modern Teams',
    description:
      'Web, user, and product analytics in one seamless platform. Track everything that matters. Understand your users. Ship with confidence.',
  },
  icons: {
    icon: [
      { url: '/icons/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    shortcut: ['/icons/favicon.ico'],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180' },
      { url: '/icons/apple-touch-icon-167x167.png', sizes: '167x167' },
      { url: '/icons/apple-touch-icon-152x152.png', sizes: '152x152' },
    ],
    other: [
      { rel: 'manifest', url: '/meta/site.webmanifest' },
      { rel: 'msapplication-config', url: '/meta/browserconfig.xml' },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: 'https://signalsplash.com',
  },
};

export const viewport: Viewport = {
  themeColor: '#07101D',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning lang="en" className={`dark ${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <meta name="darkreader-lock" />
      </head>
      <body suppressHydrationWarning className="antialiased">
        <SignalSplashAnalyticsProvider config={analyticsConfig}>
          <ThemePreferenceSync />
          {children}
        </SignalSplashAnalyticsProvider>
      </body>
    </html>
  );
}
