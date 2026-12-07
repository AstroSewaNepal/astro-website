import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { LiveHost } from '@/components/live/live-host';
import { accountHome, accountKind, signInAgainPath } from '@/lib/auth/account';

export const metadata: Metadata = { title: 'Go Live', robots: { index: false } };

/** As on the chat pages: on phones the stream's message bar lifts with the keyboard. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
  interactiveWidget: 'resizes-content',
};

/** Going live from the browser (the app's Go Live + live-broadcast route), opened by the Live card on Home. */
export default async function AstrologerLivePage() {
  const session = await auth();
  if (!session?.user) redirect(signInAgainPath('/astrologer/live'));
  if (accountKind(session.user.roles) !== 'astrologer') redirect(accountHome(session.user.roles));
  return (
    <LiveHost
      me={{
        id: session.user.id ?? '',
        name: session.user.name ?? 'Astrologer',
        photo: session.user.image ?? null,
      }}
    />
  );
}
