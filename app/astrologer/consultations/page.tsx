import type { Metadata } from 'next';

import { AstrologerConsultations } from '@/components/astrologer/astrologer-consultations';
import { astrologerConsultationTab } from '@/lib/astrologer/consultations';
import { planView } from '@/lib/booking/consultations';

export const metadata: Metadata = { title: 'My Consultations' };

type Props = { searchParams: Promise<{ tab?: string | string[]; plans?: string | string[] }> };

/** The astrologer's upcoming and past sessions (the app's "Chat History") and the plans clients bought from them. */
export default async function AstrologerConsultationsPage({ searchParams }: Props) {
  const params = await searchParams;
  const tab = astrologerConsultationTab(params.tab);
  const plans = planView(params.plans);
  return <AstrologerConsultations key={`${tab}-${plans}`} initialTab={tab} initialPlans={plans} />;
}
