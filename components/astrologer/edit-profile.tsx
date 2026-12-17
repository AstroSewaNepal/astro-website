'use client';

import { SubpageTitle } from '@/components/account/subpage-back';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';

import { AstrologerSignupForm } from '@/components/account/onboarding/astrologer-signup-form';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerMe } from '@/lib/account/astrologer-onboarding';
import { ME_QUERY_KEY } from '@/lib/account/profile';

/** The app's EditProfile/Astrologer: the sign-up form's fields and rules, saved without going back to review. */
export function AstrologerEditProfile() {
  const backend = useBackendClient();
  // Same query as the astrologer gate, so it is usually already loaded.
  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<AstrologerMe>('/users/me'),
  });
  if (me.isError) {
    return (
      <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
        <p>We could not load your profile.</p>
        <button type="button" onClick={() => me.refetch()} className="mt-3 text-primary underline">
          Try again
        </button>
      </div>
    );
  }
  if (!me.data) {
    return (
      <div className="flex justify-center py-20" role="status" aria-label="Loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <>
      <SubpageTitle title="Edit Profile" />
      <AstrologerSignupForm me={me.data} status={null} mode="edit" />
    </>
  );
}
