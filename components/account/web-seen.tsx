'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';

import { useBackendClient } from '@/hooks/use-backend-client';
import { accountKind } from '@/lib/auth/account';

// The backend counts an astrologer as online for 2.5 minutes after a check-in (WEB_ONLINE_MS there).
const EVERY_MS = 60_000;

/**
 * Shows a signed-in astrologer as online while any page of the site is open, background tabs too. Closing the site
 * just stops the check-ins, so nobody stays online by mistake and the app's own status is never touched.
 */
export function WebSeen() {
  const backend = useBackendClient();
  const { data: session, status } = useSession();
  const on = status === 'authenticated' && accountKind(session?.user?.roles) === 'astrologer';

  useEffect(() => {
    if (!on) return;
    const checkIn = () => void backend.post('/users/me/web-seen').catch(() => undefined);
    // Back on the tab (or the laptop woke up): don't wait for the next minute.
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkIn();
    };
    checkIn();
    const timer = window.setInterval(checkIn, EVERY_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [on, backend]);

  return null;
}
