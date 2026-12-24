import type { Metadata } from 'next';

import { RemedyCategories } from '@/components/remedies/remedy-categories';
import { ASTROLOGER_REMEDIES_PATH } from '@/lib/astrologer/remedies';
import { sendAstrologerTo } from '@/lib/auth/require-client';

export const metadata: Metadata = {
  title: 'Remedies',
  description:
    'Pujas, rituals, gemstones and spiritual products recommended by AstroSewa astrologers, delivered to you.',
  alternates: { canonical: '/remedies' },
};

export default async function RemediesPage() {
  await sendAstrologerTo(ASTROLOGER_REMEDIES_PATH);
  return <RemedyCategories />;
}
