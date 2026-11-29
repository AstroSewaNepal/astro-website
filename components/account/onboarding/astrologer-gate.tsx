'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';

import { useBackendClient } from '@/hooks/use-backend-client';
import {
  type AstrologerMe,
  onboardingStatusKey,
  type OnboardingStatus,
  onboardingView,
} from '@/lib/account/astrologer-onboarding';
import { ME_QUERY_KEY } from '@/lib/account/profile';
import { BackendError } from '@/lib/backend/client';
import { SUPPORT_EMAILS } from '@/lib/support/support';

import { ApprovalWelcome } from './approval-welcome';
import { AstrologerSignupForm } from './astrologer-signup-form';
import { OnboardingStatusView } from './onboarding-status-view';
import { SignOutButton } from './sign-out-button';

/**
 * The astrologer area opens only for an approved (active) account, like the app's astrologer-role layout.
 * Before that, every /astrologer page shows the sign-up form or the onboarding status instead, without the menu.
 */
export function AstrologerGate({ children }: { children: React.ReactNode }) {
  const backend = useBackendClient();
  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<AstrologerMe>('/users/me'),
  });
  const id = me.data?.user._id;
  const status = useQuery({
    queryKey: onboardingStatusKey(id ?? ''),
    // Astrologers from before onboarding existed have no record (404): treat that as none.
    queryFn: async () => {
      try {
        return await backend.get<OnboardingStatus>(`/onboarding-status/${id}`);
      } catch (error) {
        if (error instanceof BackendError && error.status === 404) return null;
        throw error;
      }
    },
    enabled: !!id,
    retry: false,
  });

  if (me.isPending || (id && status.isPending)) {
    return (
      <div className="flex flex-1 justify-center py-24" role="status" aria-label="Loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (me.isError || status.isError) {
    return (
      <OnboardingFrame>
        <div className="py-16 text-center font-app text-[17px] text-[#4a1a1a]">
          <p>We could not load your account.</p>
          <button
            type="button"
            onClick={() => (me.isError ? me.refetch() : status.refetch())}
            className="mt-3 text-primary underline"
          >
            Try again
          </button>
        </div>
      </OnboardingFrame>
    );
  }

  const view = onboardingView(!!me.data.astrologerDetails?.isAstrologerActive, status.data);
  if (view === 'active') {
    return (
      <>
        {children}
        <ApprovalWelcome astrologerId={me.data.user._id} status={status.data} />
      </>
    );
  }
  return (
    <OnboardingFrame>
      {view === 'form' ? (
        <AstrologerSignupForm me={me.data} status={status.data ?? null} />
      ) : view === 'review' ? (
        <OnboardingStatusView />
      ) : (
        <InactiveAccount />
      )}
    </OnboardingFrame>
  );
}

function OnboardingFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="container mx-auto w-full min-w-0 flex-1 px-4 pb-16 pt-3 font-app lg:px-0">
      {children}
    </main>
  );
}

/** Approved once but switched off by an admin, or no onboarding record: nothing to do here but ask support. */
function InactiveAccount() {
  return (
    <section className="mx-auto max-w-[560px] py-10 text-center">
      <h1 className="text-[28px] text-primary lg:text-[34px]">Account not active</h1>
      <p className="mt-4 text-[17px] text-[#4a1a1a]">
        Your astrologer account is not active right now. Please contact us at{' '}
        <a href={`mailto:${SUPPORT_EMAILS[0]}`} className="text-primary underline">
          {SUPPORT_EMAILS[0]}
        </a>
        .
      </p>
      <SignOutButton className="mt-8" />
    </section>
  );
}
