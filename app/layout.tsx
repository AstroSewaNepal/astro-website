import type { Metadata, Viewport } from 'next';
import { Tiro_Devanagari_Sanskrit, Sahitya, Mukta, Nunito, Raleway, Lato } from 'next/font/google';
import Script from 'next/script';
import { SessionProvider } from 'next-auth/react';

import './globals.css';
import clsx from 'clsx';

import { CallProvider } from '@/components/call/call-provider';
import paper from '@/components/images/background.webp';
import { SiteChrome } from '@/components/layout/site-chrome';
import { LiveHostProvider } from '@/components/live/live-host-provider';
import { LiveViewerProvider } from '@/components/live/live-viewer-provider';
import { env } from '@/lib/env';
import { outsideTripScript } from '@/lib/navigation/outside-trip';
import { STANDALONE_LANDING_SCRIPT } from '@/lib/pwa/home-screen';

const tiroDevanagari = Tiro_Devanagari_Sanskrit({
  variable: '--font-tiro-devanagari',
  subsets: ['latin', 'devanagari'],
  weight: '400',
});

const sahitya = Sahitya({
  variable: '--font-sahitya',
  subsets: ['latin', 'devanagari'],
  weight: ['400', '700'],
});

const mukta = Mukta({
  variable: '--font-mukta',
  subsets: ['latin', 'devanagari'],
  weight: '400',
});

// The app's main font: the logged-in web app pages use it so phones look like the app (font-app).
const nunito = Nunito({
  variable: '--font-nunito',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const raleway = Raleway({
  variable: '--font-raleway',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const lato = Lato({
  variable: '--font-lato',
  subsets: ['latin'],
  weight: ['400', '700'],
});

const SITE_URL = env.siteUrl;

export const metadata: Metadata = {
  title: {
    default: "Astro Sewa - Nepal's Trusted Online Astrology Platform",
    template: '%s | Astro Sewa',
  },
  description:
    "Astro Sewa is Nepal's most trusted online astrology platform, connecting you with over 1000+ verified and experienced astrologers. Get personalized Vedic astrology guidance, daily horoscopes, birth chart readings, and expert consultations for love, career, health, and finances.",
  keywords: [
    'astrology',
    'vedic astrology',
    'online astrology',
    'astrologer consultation',
    'horoscope',
    'birth chart',
    'Nepal astrology',
    'astrology Nepal',
    'astrologer Nepal',
    'daily horoscope',
    'astrology reading',
    'puja bidhi',
    'Astro Sewa',
  ],
  authors: [{ name: 'Astro Sewa Pvt. Ltd.' }],
  creator: 'Astro Sewa Pvt. Ltd.',
  publisher: 'Astro Sewa Pvt. Ltd.',
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Astro Sewa',
    title: "Astro Sewa - Nepal's Trusted Online Astrology Platform",
    description:
      'Connect with 1000+ verified astrologers for personalized Vedic astrology guidance, daily horoscopes, and expert consultations.',
    images: [
      {
        url: '/og-default.png',
        width: 1200,
        height: 630,
        alt: "Astro Sewa - Nepal's Trusted Online Astrology Platform",
      },
    ],
  },
  icons: {
    icon: [
      {
        url: '/light_favicon.svg',
        type: 'image/svg+xml',
        sizes: 'any',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/dark_favicon.svg',
        type: 'image/svg+xml',
        sizes: 'any',
        media: '(prefers-color-scheme: light)',
      },
    ],
    shortcut: [
      {
        url: '/light_favicon.svg',
        type: 'image/svg+xml',
        sizes: 'any',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/dark_favicon.svg',
        type: 'image/svg+xml',
        sizes: 'any',
        media: '(prefers-color-scheme: light)',
      },
    ],
    // iPhones ignore SVG here and would screenshot the page instead; this is the iOS app's icon.
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  // iPhone "Add to Home Screen": opens without Safari's bars. The default status bar keeps the dark clock
  // readable on our light header (black-translucent would put white text over it).
  appleWebApp: {
    capable: true,
    title: 'AstroSewa',
    statusBarStyle: 'default',
  },
  // Next only emits the newer mobile-web-app-capable; iOS before 16.4 (no manifest support) needs this one.
  other: { 'apple-mobile-web-app-capable': 'yes' },
  twitter: {
    card: 'summary_large_image',
    title: "Astro Sewa - Nepal's Trusted Online Astrology Platform",
    description:
      'Connect with 1000+ verified astrologers for personalized Vedic astrology guidance, daily horoscopes, and expert consultations.',
    images: ['/og-default.png'],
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

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Lets pages reach the notch / home-bar areas; globals.css and the bottom tabs pad with env(safe-area-inset-*).
  viewportFit: 'cover',
  // Browser bar / Android status bar: matches the light page top.
  themeColor: '#ffffff',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;

  return (
    <html lang="en">
      <head>
        {/* Before anything is drawn: Back skips eSewa, HBL and Google pages after paying or signing in
            (lib/navigation/outside-trip.ts). */}
        <script dangerouslySetInnerHTML={{ __html: outsideTripScript(paper.src) }} />
        {/* Home Screen app: no landing page, straight to home or sign-in (lib/pwa/home-screen.ts). */}
        <script dangerouslySetInnerHTML={{ __html: STANDALONE_LANDING_SCRIPT }} />
      </head>
      <body
        className={clsx(
          tiroDevanagari.variable,
          sahitya.variable,
          mukta.variable,
          nunito.variable,
          raleway.variable,
          lato.variable,
          `antialiased`,
        )}
      >
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${gaId}');
              `}
            </Script>
          </>
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Astro Sewa',
              legalName: 'Astro Sewa Pvt. Ltd.',
              url: SITE_URL,
              logo: `${SITE_URL}/icons/icon-512.png`,
              description:
                "Nepal's trusted online astrology platform connecting seekers with 1000+ verified Vedic astrologers.",
              address: {
                '@type': 'PostalAddress',
                streetAddress: 'Shankhamul 10, New Baneshwor',
                addressLocality: 'Kathmandu',
                addressCountry: 'NP',
              },
              contactPoint: {
                '@type': 'ContactPoint',
                telephone: '+9779818080676',
                contactType: 'customer support',
                email: 'support@astrosewa.com',
              },
              sameAs: [],
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Astro Sewa',
              url: SITE_URL,
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: `${SITE_URL}/blogs?q={search_term_string}`,
                },
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
        <SessionProvider>
          {/* Above every layout so a call survives moving to any page (call-provider.tsx). */}
          <CallProvider>
            {/* An astrologer's live stream survives page changes the same way (live-host-provider.tsx). */}
            <LiveHostProvider>
              {/* And a client's paid live call (live-viewer-provider.tsx). */}
              <LiveViewerProvider>
                <SiteChrome>{children}</SiteChrome>
              </LiveViewerProvider>
            </LiveHostProvider>
          </CallProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
