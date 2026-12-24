import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { accountHome, accountKind, signInAgainPath } from '@/lib/auth/account';

/**
 * Client-only pages (the app's user routes): guests log in and come back to `here` (shared links included);
 * astrologers and admins go to their own home, since the app only lets clients in.
 */
export async function requireClient(here: string): Promise<void> {
  const session = await auth();
  if (!session?.user) redirect(signInAgainPath(here));
  if (accountKind(session.user.roles) !== 'client') redirect(accountHome(session.user.roles));
}

/** The client's public pages (Astro Connect, the shop): a signed-in astrologer goes to their own version instead. */
export async function sendAstrologerTo(path: string): Promise<void> {
  const session = await auth();
  if (accountKind(session?.user?.roles) === 'astrologer') redirect(path);
}

/** Pages guests may see too (the astrologer profile); astrologers and admins still go to their own home. */
export async function allowClientOrGuest(): Promise<void> {
  const session = await auth();
  if (!session?.user) return;
  if (accountKind(session.user.roles) !== 'client') redirect(accountHome(session.user.roles));
}
