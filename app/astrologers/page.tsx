import { Suspense } from 'react';
import type { Metadata } from 'next';

import { AstroConnectList } from '@/components/astrologers/astro-connect-list';
import { ACCOUNT_HOME } from '@/lib/auth/account';
import { sendAstrologerTo } from '@/lib/auth/require-client';

export const metadata: Metadata = {
  title: 'Talk to Astrologer',
  description:
    'Find a verified AstroSewa astrologer by expertise, language and rating, and book a chat or call consultation.',
  alternates: { canonical: '/astrologers' },
};

export default async function AstrologersPage() {
  await sendAstrologerTo(ACCOUNT_HOME.astrologer);
  return (
    // useSearchParams (the filters) needs a Suspense boundary.
    <Suspense fallback={null}>
      <AstroConnectList />
    </Suspense>
  );
}
