import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { SignInPanel } from '@/components/auth/sign-in-panel';
import { accountHome, safeReturnPath } from '@/lib/auth/account';
import { isSignInError } from '@/lib/auth/google-signin';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ callbackUrl?: string; role?: string; error?: string }>;
};

/** Client and astrologer sign-in (Figma login layout, app sign-in content). The admin login is at /admin. */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  let session = null;
  try {
    session = await auth();
  } catch {
    // invalid / expired JWT: treat as logged out
  }
  const { callbackUrl, role, error } = await searchParams;
  if (session?.user) {
    redirect(safeReturnPath(callbackUrl, accountHome(session.user.roles)));
  }

  return (
    // Just the panel, centred at every width (boss, 2026-12-12: no side illustration).
    // Phones: the section is as tall as the screen under the header and the panel fills it (the chakra takes what
    // is left), so the page does not scroll unless the screen is too short for the panel's smallest size.
    <section className="container mx-auto flex justify-center px-6 py-4 max-lg:min-h-[calc(100dvh-var(--site-header-h,64px))] lg:px-0 lg:py-16">
      <SignInPanel
        initialRole={role === 'astrologer' ? 'astrologer' : 'client'}
        callbackUrl={safeReturnPath(callbackUrl, '')}
        error={isSignInError(error) ? error : undefined}
      />
    </section>
  );
}
