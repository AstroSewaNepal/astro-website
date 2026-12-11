import type { Metadata } from 'next';

import { ManageRemedies } from '@/components/astrologer/manage-remedies';

export const metadata: Metadata = { title: 'Manage Remedies' };

type Props = { searchParams: Promise<{ saved?: string | string[] }> };

export default async function ManageRemediesPage({ searchParams }: Props) {
  const saved = (await searchParams).saved;
  return <ManageRemedies saved={saved === 'created' || saved === 'updated' ? saved : null} />;
}
