import type { Metadata } from 'next';

import { ManagePackages } from '@/components/astrologer/manage-packages';
import { packageTab } from '@/lib/booking/packages';

export const metadata: Metadata = { title: 'Manage Packages' };

type Props = { searchParams: Promise<{ tab?: string | string[] }> };

export default async function ManagePackagesPage({ searchParams }: Props) {
  const tab = packageTab((await searchParams).tab);
  return <ManagePackages key={tab} initialTab={tab} />;
}
