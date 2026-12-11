import type { Metadata } from 'next';

import { RemedyDetail } from '@/components/remedies/remedy-detail';

export const metadata: Metadata = { title: 'Remedy' };

type Props = { params: Promise<{ id: string }> };

export default async function AstrologerRemedyPage({ params }: Props) {
  const { id } = await params;
  return <RemedyDetail remedyId={id} />;
}
