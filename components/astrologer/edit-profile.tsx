'use client';

import { SubpageTitle } from '@/components/account/subpage-back';
import { useQuery } from '@tanstack/react-query';

import { AstrologerSignupForm } from '@/components/account/onboarding/astrologer-signup-form';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerMe } from '@/lib/account/astrologer-onboarding';
import { ME_QUERY_KEY } from '@/lib/account/profile';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';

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
      <DesignError onRetry={() => void me.refetch()} />
    );
  }
  if (!me.data) {
    return (
      <DesignLoading />
    );
  }
  return (
    <>
      <SubpageTitle title="Edit Profile" />
      <AstrologerSignupForm me={me.data} status={null} mode="edit" />
    </>
  );
}
