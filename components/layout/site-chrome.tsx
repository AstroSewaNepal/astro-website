'use client';

import { Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import clsx from 'clsx';

import LandingPageCSS from '@/app/landing-page.module.css';
import Footer from '@/components/pages/landing/footer';
import { LandingHeader } from '@/components/pages/landing/header/landing-header';
import { isAccountPage, isClientShellPage } from '@/lib/account/nav';
import { accountKind } from '@/lib/auth/account';
import { HoroscopeLocaleProvider } from '@/lib/i18n';

/** Paths that use their own chrome (admin, auth) — no marketing header/footer/locale shell. */
// /login (client + astrologer sign-in) keeps the site header and footer, like the Figma.
const STANDALONE_PREFIXES = ['/admin', '/sign-in'] as const;
function usesMarketingChrome(pathname: string | null): boolean {
  if (!pathname) return true;
  return !STANDALONE_PREFIXES.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Common shell for marketing pages: `HoroscopeLocaleProvider`, `LandingHeader`, page content, `Footer`.
 * Skipped for admin and auth routes so those UIs stay full-screen without duplicate chrome.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const hasTabs =
    isAccountPage(pathname) ||
    (isClientShellPage(pathname) && accountKind(session?.user?.roles) === 'client');
  const wrap = useMemo(() => usesMarketingChrome(pathname), [pathname]);

  if (!wrap) {
    return <>{children}</>;
  }

  return (
    <Suspense fallback={null}>
      <HoroscopeLocaleProvider>
        <div
          data-site-chrome
          className={clsx(
            LandingPageCSS.background,
            'flex min-h-screen min-w-0 flex-col',
            // desktop account shell: header, page and footer sit right of the fixed sidebar (account-shell.tsx)
            'lg:has-[[data-account-shell]]:pl-[var(--account-sidebar-w)]',
            // room for the fixed bottom tabs (64px + the iPhone home bar) of the logged-in pages on phones/tablets
            hasTabs && 'pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0',
          )}
        >
          <LandingHeader />
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          {/* Logged-in pages: no footer on phones and tablets, the bottom tabs end the page (boss, 2026-12-01) */}
          <div className={clsx(hasTabs && 'hidden lg:block')}>
            <Footer />
          </div>
        </div>
      </HoroscopeLocaleProvider>
    </Suspense>
  );
}
