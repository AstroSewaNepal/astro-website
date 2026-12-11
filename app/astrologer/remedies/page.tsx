import type { Metadata } from 'next';

import { ManageRemediesLink } from '@/components/astrologer/manage-remedies';
import { RemedyCategories } from '@/components/remedies/remedy-categories';

export const metadata: Metadata = { title: 'Remedies' };

/** The app's astrologer Remedies tab: the shop without a cart, plus Manage for astrologers who sell remedies. */
export default function AstrologerRemediesPage() {
  return <RemedyCategories action={<ManageRemediesLink />} />;
}
