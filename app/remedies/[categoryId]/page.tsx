import type { Metadata } from 'next';

import { RemedyList } from '@/components/remedies/remedy-list';
import { astrologerCategoryPath } from '@/lib/astrologer/remedies';
import { sendAstrologerTo } from '@/lib/auth/require-client';

export const metadata: Metadata = { title: 'Remedies' };

type Props = { params: Promise<{ categoryId: string }> };

export default async function RemedyCategoryPage({ params }: Props) {
  const { categoryId } = await params;
  await sendAstrologerTo(astrologerCategoryPath(categoryId));
  return <RemedyList categoryId={categoryId} />;
}
