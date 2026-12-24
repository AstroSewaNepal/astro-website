import type { Metadata } from 'next';

import { AstrologerProfile } from '@/components/astrologers/profile/astrologer-profile';
import { allowClientOrGuest } from '@/lib/auth/require-client';

// Open to guests (booking, following and gifts ask them to log in), but not for search engines.
export const metadata: Metadata = {
  title: 'Astrologer Profile',
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ id: string }> };

export default async function AstrologerProfilePage({ params }: Props) {
  const { id } = await params;
  await allowClientOrGuest();
  return <AstrologerProfile astrologerId={id} />;
}
