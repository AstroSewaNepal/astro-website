'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import clsx from 'clsx';

import { AstroChakraImage } from '@/components/images';
import AstroSewaLogo from '@/components/logo';

import {
  ACCOUNT_NAV,
  type AccountNavItem,
  hasOwnBack,
  parentPage,
  type PrivateKind,
} from '@/lib/account/nav';

function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-flex items-center gap-1 font-app text-[15px] text-app-primary-900 lg:text-[17px]"
    >
      <ChevronLeft className="h-5 w-5" aria-hidden />
      back
    </Link>
  );
}

function SearchAwareBackLink({ pathname }: { pathname: string }) {
  const search = useSearchParams();
  const href = parentPage(pathname, search ? new URLSearchParams(search.toString()) : null);
  return href ? <BackLink href={href} /> : null;
}

/** Home is active only on itself; other items also cover their sub-pages. */
function isActive(pathname: string, item: AccountNavItem, homeHref: string) {
  if (item.href === homeHref) return pathname === homeHref;
  const under = (path: string) => path === item.href || path.startsWith(`${item.href}/`);
  // A sub-page also lights up its parent's item (a profile -> Astro Connect).
  return under(pathname) || under(parentPage(pathname) ?? '');
}

function SidebarItem({ item, active }: { item: AccountNavItem; active: boolean }) {
  const Icon = item.icon;
  const body = (
    <>
      <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={active ? 2 : 1.75} aria-hidden />
      <span className="flex-1">{item.label}</span>
      {item.soon ? <span className="text-xs text-app-neutral-500">Soon</span> : null}
    </>
  );
  const base =
    'flex items-center gap-3.5 rounded-xl px-4 py-2.5 font-app text-[15.5px] transition-colors';
  if (item.soon) {
    return (
      <span aria-disabled className={clsx(base, 'cursor-default text-app-primary-800/45')}>
        {body}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        base,
        active
          ? 'bg-primary font-semibold text-white shadow-[0_8px_18px_-10px_rgba(114,10,11,0.7)]'
          : 'text-app-primary-900 hover:bg-app-primary-800/[0.07] hover:text-primary',
      )}
    >
      {body}
    </Link>
  );
}

/** Bottom of the client sidebar: the app's main action, so the menu never ends in empty space. */
function SidebarPromo() {
  return (
    <Link
      href="/astrologers"
      className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-[#8c1517] via-app-primary-800 to-[#4a0607] p-4 text-white shadow-[0_12px_28px_-14px_rgba(74,6,7,0.8)]"
    >
      <span
        aria-hidden
        className="absolute -right-8 -top-8 h-32 w-32 bg-app-accent-400 opacity-25 transition-transform duration-700 [mask-repeat:no-repeat] [mask-size:contain] group-hover:rotate-45"
        style={{ maskImage: `url(${AstroChakraImage.src})` }}
      />
      <span className="relative block font-app text-[16px] font-bold leading-snug">
        Talk to an astrologer
      </span>
      <span className="relative mt-1 block font-app text-[13px] leading-snug text-white/75">
        Chat or call verified astrologers, any time.
      </span>
      <span className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-app-accent-400 px-3 py-1 font-app text-[13px] font-bold text-app-primary-900">
        Connect now
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function TabItem({ item, active }: { item: AccountNavItem; active: boolean }) {
  const Icon = item.icon;
  const TabIcon = item.tabIcon;
  const body = (
    <>
      {/* Active tab: the icon sits in a soft maroon pill. */}
      <span
        className={clsx(
          'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
          active && 'bg-app-primary-800/10',
        )}
      >
        {TabIcon ? (
          <TabIcon className="h-6 w-6" active={active} />
        ) : (
          <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
        )}
      </span>
      <span className={clsx('max-w-full truncate text-[11px] leading-4', active && 'font-bold')}>
        {item.label}
      </span>
    </>
  );
  const base = 'flex min-w-0 flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 font-app';
  if (item.soon) {
    return (
      <span aria-disabled className={clsx(base, 'text-app-primary-400/50')}>
        {body}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      // The app's tab colours (primary800 / primary400).
      className={clsx(base, active ? 'text-app-primary-800' : 'text-app-primary-400')}
    >
      {body}
    </Link>
  );
}

/**
 * Logged-in area inside the site header/footer (Figma): left sidebar on desktop, the app's bottom tabs on phones.
 * The phone tab bar is fixed; SiteChrome adds the matching bottom padding so the footer isn't covered.
 */
export function AccountShell({ kind, children }: { kind: PrivateKind; children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const nav = ACCOUNT_NAV[kind];
  const homeHref = nav.tabs[0].href;
  const parent = hasOwnBack(pathname) ? null : parentPage(pathname);

  return (
    <div
      data-account-shell
      className="flex w-full min-w-0 flex-1 px-4 pb-12 lg:px-10 lg:pb-16 xl:px-12"
    >
      {/* The app's own "Nepali kagaz" (PaperBackground, boss 2026-12-16): its paper-bg photo stretched over the
          screen at 45% under a 25% cream veil, on the cream page colour. A still layer behind everything, like the
          app's screen (one photo can't stretch down a long page; background-attachment: fixed fails on iPhone).
          30 KB, and SiteChrome drops the site's 103 KB texture on these pages. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[url('/images/app/paper-bg.webp')] bg-cover bg-center opacity-45" />
        <div className="absolute inset-0 bg-app-secondary opacity-25" />
      </div>
      {/* Desktop: fixed full-height sidebar with its own scroll; the page scrolls beside it. SiteChrome pads by
          --account-sidebar-w and the header turns into the top bar (the `shell` variant, globals.css). */}
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-[var(--account-sidebar-w)] flex-col border-r border-app-primary-100 bg-app-secondary/90 shadow-[6px_0_30px_-18px_rgba(92,56,23,0.35)] backdrop-blur-sm lg:flex"
        aria-label="Account menu"
      >
        {/* The logo goes to the public landing page, like everywhere on the site (Home is the first menu item). */}
        <Link href="/" className="block px-7 pb-4 pt-7" aria-label="Astro Sewa landing page">
          <AstroSewaLogo className="h-auto w-[150px] text-app-primary-800" />
        </Link>
        <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4 [scrollbar-width:thin]">
          {nav.sidebar.map((group, i) => (
            <ul
              key={i}
              className={clsx(
                'flex flex-col gap-0.5 py-3',
                i > 0 && 'border-t border-dashed border-app-primary-800/20',
              )}
            >
              {group.map(item => (
                <li key={item.href}>
                  <SidebarItem item={item} active={isActive(pathname, item, homeHref)} />
                </li>
              ))}
            </ul>
          ))}
          {kind === 'client' ? (
            // Hidden on short screens (a 768px-tall laptop), where it would push the menu into scrolling.
            <div className="mt-auto pt-3 [@media(max-height:860px)]:hidden">
              <SidebarPromo />
            </div>
          ) : null}
        </nav>
      </aside>

      <main className="mx-auto w-full min-w-0 max-w-[1360px] flex-1 py-3 font-app lg:py-8">
        {/* Only sub-pages get back (it goes up one level): first-level pages have the sidebar on desktop and the
            tabs/drawer on phones, where back would just repeat Home. */}
        {parent ? (
          // The query can change where back goes; until it's read (static render) the path alone decides.
          <Suspense fallback={<BackLink href={parent} />}>
            <SearchAwareBackLink pathname={pathname} />
          </Suspense>
        ) : null}
        {children}
      </main>

      <nav
        aria-label="Account tabs"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-app-neutral-300 bg-app-secondary/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(92,56,23,0.08)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-xl px-1">
          {nav.tabs.map(item => (
            <TabItem key={item.href} item={item} active={isActive(pathname, item, homeHref)} />
          ))}
        </div>
      </nav>
    </div>
  );
}
