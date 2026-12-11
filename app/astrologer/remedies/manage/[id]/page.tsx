import type { Metadata } from 'next';

import { RemedyEditor } from '@/components/astrologer/remedy-form';

export const metadata: Metadata = { title: 'Update Remedy' };

type Props = { params: Promise<{ id: string }> };

export default async function UpdateRemedyPage({ params }: Props) {
  const { id } = await params;
  return <RemedyEditor key={id} remedyId={id} />;
}
