import type { Metadata } from 'next';

import { AstrologerConsultations } from '@/components/astrologer/astrologer-consultations';
import { astrologerConsultationTab } from '@/lib/astrologer/consultations';

export const metadata: Metadata = { title: 'My Consultations' };

type Props = { searchParams: Promise<{ tab?: string | string[] }> };

/** The astrologer's past sessions (the app's "Chat History"); the layout already checks the login. */
export default async function AstrologerConsultationsPage({ searchParams }: Props) {
  const tab = astrologerConsultationTab((await searchParams).tab);
  return <AstrologerConsultations key={tab} initialTab={tab} />;
}
