import type { Metadata } from 'next';

import { AstrologerEditProfile } from '@/components/astrologer/edit-profile';

export const metadata: Metadata = { title: 'Edit Profile' };

export default function AstrologerEditProfilePage() {
  return <AstrologerEditProfile />;
}
