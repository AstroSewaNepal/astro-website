'use client';

import { Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import clsx from 'clsx';

import LandingPageCSS from '@/app/landing-page.module.css';
import Footer from '@/components/pages/landing/footer';
import { LandingHeader } from '@/components/pages/landing/header/landing-header';
import { PullToRefresh } from '@/components/pwa/pull-to-refresh';
import { ReloadAtTop } from '@/components/pwa/reload-at-top';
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

/** /login and its steps (reactivation etc.). */
function isLoginPage(pathname: string | null): boolean {
  return pathname === '/login' || !!pathname?.startsWith('/login/');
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
            'flex min-w-0 flex-col',
            // Sign-in fits exactly one screen on phones: the visible height (dvh), not the tallest one, which would
            // leave the page scrollable by the height of the browser's address bar.
            isLoginPage(pathname) ? 'min-h-dvh' : 'min-h-screen',
            // Web app pages paint the app's own paper instead (AccountShell's still layer), so not this texture. Important:
            // the texture is an unlayered CSS module class, which beats any layered utility.
            'has-[[data-account-shell]]:!bg-none',
            // desktop account shell: header, page and footer sit right of the fixed sidebar (account-shell.tsx)
            'lg:has-[[data-account-shell]]:pl-[var(--account-sidebar-w)]',
            // room for the fixed bottom tabs (64px + the iPhone home bar) of the logged-in pages on phones/tablets
            hasTabs && 'pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0',
          )}
        >
          <LandingHeader />
          {/* Home Screen app only: pull down at the top to reload. */}
          <PullToRefresh />
          <ReloadAtTop />
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          {/* Logged-in pages: no footer on phones and tablets, the bottom tabs end the page (boss, 2026-12-01).
              Sign-in too (boss, 2026-12-16): it is the home-screen app's first page. */}
          <div className={clsx((hasTabs || isLoginPage(pathname)) && 'hidden lg:block')}>
            <Footer />
          </div>
        </div>
      </HoroscopeLocaleProvider>
    </Suspense>
  );
}
