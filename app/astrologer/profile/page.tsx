import type { Metadata } from 'next';

import { auth } from '@/auth';
import { AstrologerProfile } from '@/components/astrologers/profile/astrologer-profile';

export const metadata: Metadata = { title: 'My Profile' };

/** The astrologer's own profile, as the app's Profile/Astrologer screen (the layout already checks the login). */
export default async function AstrologerOwnProfilePage() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return <AstrologerProfile astrologerId={id} own />;
}
