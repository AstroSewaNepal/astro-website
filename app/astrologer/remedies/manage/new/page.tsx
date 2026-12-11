import type { Metadata } from 'next';

import { RemedyEditor } from '@/components/astrologer/remedy-form';

export const metadata: Metadata = { title: 'Add New Remedy' };

export default function NewRemedyPage() {
  return <RemedyEditor />;
}
