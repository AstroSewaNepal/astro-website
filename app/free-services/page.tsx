import type { Metadata } from 'next';

import { auth } from '@/auth';
import { FreeServices } from '@/components/free-services/free-services';
import { accountKind } from '@/lib/auth/account';

export const metadata: Metadata = {
  title: 'Free Services',
  description:
    'Free kundali, kundali matching, daily horoscope and the Nepali calendar from AstroSewa, plus your saved astro reports.',
  alternates: { canonical: '/free-services' },
};

export default async function FreeServicesPage() {
  const session = await auth().catch(() => null);
  return <FreeServices isClient={accountKind(session?.user?.roles) === 'client'} />;
}
