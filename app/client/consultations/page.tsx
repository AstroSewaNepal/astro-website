import type { Metadata } from 'next';

import { MyConsultations } from '@/components/booking/my-consultations';
import { consultationTab, planView } from '@/lib/booking/consultations';

export const metadata: Metadata = { title: 'My Consultations' };

type Props = { searchParams: Promise<{ tab?: string | string[]; plans?: string | string[] }> };

export default async function ClientConsultationsPage({ searchParams }: Props) {
  const params = await searchParams;
  const tab = consultationTab(params.tab);
  const plans = planView(params.plans);
  return <MyConsultations key={`${tab}-${plans}`} initialTab={tab} initialPlans={plans} />;
}
