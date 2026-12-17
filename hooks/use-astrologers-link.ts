'use client';

import { useSession } from 'next-auth/react';

export const ASTROLOGERS_PATH = '/astrologers';
export const ASTROLOGERS_SIGN_IN_PATH = `/login?callbackUrl=${encodeURIComponent(ASTROLOGERS_PATH)}`;

/**
 * Landing page "talk to an astrologer" buttons (Book Consultation, Chat Now, Talk to an Astrologer, Ask a Question):
 * signed in -> the astrologer list, signed out -> sign-in, which comes back to the list (boss, 2026-12-16).
 * While the session is still loading the sign-in link is used: /login sends a signed-in user on to the list anyway.
 */
export function useAstrologersLink(): string {
  const { data: session } = useSession();
  return session?.user ? ASTROLOGERS_PATH : ASTROLOGERS_SIGN_IN_PATH;
}
