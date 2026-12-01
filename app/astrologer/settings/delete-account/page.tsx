import type { Metadata } from 'next';

import { DeleteAccountForm } from '@/components/account/settings/delete-account-form';

export const metadata: Metadata = { title: 'Delete Account' };

export default function AstrologerDeleteAccountFormPage() {
  return <DeleteAccountForm kind="astrologer" />;
}
