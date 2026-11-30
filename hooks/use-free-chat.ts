'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';

import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import { useBackendClient } from '@/hooks/use-backend-client';
import { accountKind } from '@/lib/auth/account';
import { BackendError } from '@/lib/backend/client';
import {
  FREE_CHAT_ASTROLOGERS_KEY,
  FREE_CHAT_ASTROLOGERS_PATH,
  FREE_CHAT_STATUS_KEY,
  FREE_CHAT_STATUS_PATH,
  freeChatPath,
  type FreeChatStatus,
} from '@/lib/booking/free-chat';

/** The signed-in client's free chat. Guests, astrologers and admins have none. */
export function useFreeChatStatus(enabled = true) {
  const backend = useBackendClient();
  const { data: session } = useSession();
  const isClient = accountKind(session?.user?.roles) === 'client';
  return useQuery({
    queryKey: FREE_CHAT_STATUS_KEY,
    queryFn: () => backend.get<FreeChatStatus>(FREE_CHAT_STATUS_PATH),
    enabled: enabled && isClient,
    staleTime: 60 * 1000,
    retry: (count, error) => !(error instanceof BackendError && error.status < 500) && count < 2,
  });
}

/**
 * User ids of the astrologers offering free chat right now (clients only). A tiny request, asked again when a page
 * opens and when the tab gets focus again, so a "Free chat" button goes away soon after the astrologer or an admin
 * turns it off. No polling.
 */
export function useFreeChatAstrologers(enabled = true) {
  const backend = useBackendClient();
  const { data: session } = useSession();
  const isClient = accountKind(session?.user?.roles) === 'client';
  return useQuery({
    queryKey: FREE_CHAT_ASTROLOGERS_KEY,
    queryFn: async () =>
      (await backend.get<{ astrologerIds: string[] }>(FREE_CHAT_ASTROLOGERS_PATH)).astrologerIds,
    enabled: enabled && isClient,
    staleTime: 15 * 1000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: (count, error) => !(error instanceof BackendError && error.status < 500) && count < 2,
  });
}

/**
 * Where an astrologer's Connect Now goes instead while the client's free chat is open and the astrologer gives
 * free chats; undefined keeps Connect Now. A booked or used free chat turns it back into Connect Now.
 * The fresh offering list wins over the astrologer list's flag (which may be minutes old); until it loads, the
 * flag decides.
 */
export function useFreeChatLink(): (
  astrologer: Pick<Astrologer, 'freeConsultationEligible' | 'user'>,
) => string | undefined {
  const status = useFreeChatStatus();
  const open = status.data?.state === 'available';
  const offering = useFreeChatAstrologers(open);
  return astrologer => {
    const id = astrologer.user?._id;
    if (!open || !id) return undefined;
    const offers = offering.data
      ? offering.data.includes(id)
      : !!astrologer.freeConsultationEligible;
    return offers ? freeChatPath(id) : undefined;
  };
}
