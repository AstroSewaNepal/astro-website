import type { Metadata } from 'next';

import DownloadApp from '@/components/pages/landing/download-app';

export const metadata: Metadata = {
  title: 'Download App | Astro Sewa',
  description:
    'Download the Astro Sewa mobile app for instant kundali insights, horoscopes, and astrology services.',
  alternates: {
    canonical: '/download-app',
  },
};

export default function DownloadAppPage() {
  return (
    <main className="pt-4 pb-8 md:pt-8 md:pb-12">
      <div className="container mx-auto px-6 lg:px-0">
        {/* noBorder: without it the section pulls itself up 80 px (made to sit under other content), under the nav bar here. */}
        <DownloadApp noBorder paddingClassName="py-4 md:py-6 lg:py-8" />
      </div>
    </main>
  );
}
