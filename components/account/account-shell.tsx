'use client';

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronDown, ChevronLeft, Pencil } from 'lucide-react';
import clsx from 'clsx';

import { type AccountUser, UserAvatar } from '@/components/account/account-menu';
import { SubpageBackProvider } from '@/components/account/subpage-back';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerMe } from '@/lib/account/astrologer-onboarding';
import { ME_QUERY_KEY } from '@/lib/account/profile';
import { MANAGE_REMEDIES_PATH } from '@/lib/astrologer/remedies';
import { AstroChakraImage } from '@/components/images';
import AstroSewaLogo from '@/components/logo';
import { SOCIALS } from '@/components/pages/landing/footer';

import {
  ACCOUNT_NAV,
  type AccountNavItem,
  hasOwnBack,
  parentPage,
  type PrivateKind,
} from '@/lib/account/nav';
import { PaperLayer } from '@/components/account/paper';

const noSubscribe = () => () => {};

/** The old back row, for sub-pages that don't put a back chevron beside their title yet. */
function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      // Phones and tablets: the app bar's back arrow covers it.
      className="mb-3 inline-flex items-center gap-1 font-app text-[15px] text-app-primary-900 max-lg:hidden lg:text-[17px]"
    >
      <ChevronLeft className="h-5 w-5" aria-hidden />
      back
    </Link>
  );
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

const ASTROLOGER_SETTINGS_HREF = '/astrologer/settings';

/**
 * The astrologer's Settings in the sidebar, with its "go to" pages one click away under it (boss, 2026-12-17): Manage
 * Packages, Manage Schedule and, when an admin turned it on, Manage Remedies. The switches (free chat,
 * notifications), Security and Sign out stay on the Settings page. Open on those pages, closed elsewhere; the arrow
 * opens or closes it by hand.
 */
function SidebarSettingsGroup({ item, pathname }: { item: AccountNavItem; pathname: string }) {
  const backend = useBackendClient();
  // The approval gate already loaded this; it only says whether Manage Remedies is on.
  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<AstrologerMe>('/users/me'),
  });
  const children = [
    { label: 'Manage Packages', href: '/astrologer/packages' },
    { label: 'Manage Schedule', href: '/astrologer/schedule' },
    ...(me.data?.astrologerDetails?.isRemedyManagementEnabled
      ? [{ label: 'Manage Remedies', href: MANAGE_REMEDIES_PATH }]
      : []),
  ];
  const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const activeChild = children.find(child => under(child.href))?.href ?? null;
  const onSettings = under(ASTROLOGER_SETTINGS_HREF);
  // A hand toggle holds on the page it was made on; moving to another page goes back to the default.
  const [toggle, setToggle] = useState<{ path: string; open: boolean } | null>(null);
  const open = toggle?.path === pathname ? toggle.open : onSettings || !!activeChild;
  return (
    <>
      <div className="relative">
        <SidebarItem item={item} active={onSettings} />
        <button
          type="button"
          aria-label={open ? 'Hide settings pages' : 'Show settings pages'}
          aria-expanded={open}
          onClick={() => setToggle({ path: pathname, open: !open })}
          className={clsx(
            'absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full transition-colors',
            onSettings
              ? 'text-white hover:bg-white/15'
              : 'text-app-primary-800 hover:bg-app-primary-800/[0.08]',
          )}
        >
          <ChevronDown
            className={clsx('h-4 w-4 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </button>
      </div>
      {open ? (
        <ul className="mb-1 ml-[30px] mt-0.5 flex flex-col gap-0.5 border-l border-dashed border-app-primary-800/25 pl-3">
          {children.map(child => {
            const active = child.href === activeChild;
            return (
              <li key={child.href}>
                <Link
                  href={child.href}
                  aria-current={active ? 'page' : undefined}
                  className={clsx(
                    'block rounded-lg px-3 py-1.5 font-app text-[14.5px] transition-colors',
                    active
                      ? 'bg-app-primary-800/[0.09] font-semibold text-primary'
                      : 'text-app-primary-900 hover:bg-app-primary-800/[0.07] hover:text-primary',
                  )}
                >
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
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

/** The drawer's profile block, same layout: centred photo, name, email and a solid Edit/View Profile button. */
function SidebarProfile({
  user,
  profile,
}: {
  user: AccountUser;
  profile: { label: string; href: string };
}) {
  return (
    <div className="shrink-0 border-b border-dashed border-app-primary-800/20 pb-4 pt-4 text-center">
      <UserAvatar
        user={user}
        className="mx-auto h-[72px] w-[72px]"
        fallbackClassName="bg-app-primary-100 text-[24px]"
      />
      <p className="mt-2 truncate font-app text-[17px] font-bold text-app-primary-800">
        {user.name}
      </p>
      <p className="truncate font-app text-[13px] text-app-primary-400">{user.email}</p>
      <Link
        href={profile.href}
        className="mt-3 inline-flex items-center gap-2 rounded-full bg-app-primary-800 px-5 py-2 font-app text-[15px] text-white transition-colors hover:bg-app-primary-900"
      >
        {profile.label}
        <Pencil className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}

/** The drawer's "Find us at" links, at the foot of the sidebar. */
function SidebarSocials() {
  return (
    <div className="mt-3 shrink-0 border-t border-dashed border-app-primary-800/20 px-3 pb-5 pt-3">
      <p className="font-app text-[13px] font-bold text-app-primary-800">Find us at</p>
      <ul className="mt-2 flex justify-between gap-1">
        {SOCIALS.map(s => (
          <li key={s.href}>
            <a
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-[0_4px_10px_-6px_rgba(92,56,23,0.5)] transition-transform hover:-translate-y-0.5"
            >
              <Image src={s.logo} alt="" className="h-4 w-4 object-contain" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A tab's label, as the app's (Text size xxs, weight medium, one line, adjustsFontSizeToFit): 12 px, and a label
 * wider than its tab ("Consultations" on small phones) gets a smaller font instead of being cut off.
 */
function TabLabel({ text, active }: { text: string; active: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const fit = () => {
      el.style.fontSize = '';
      const room = box.clientWidth;
      const need = el.scrollWidth;
      if (room > 0 && need > room)
        el.style.fontSize = `${Math.floor((12 * room * 10) / need) / 10}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    // The font loads after the first measure.
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [text]);
  return (
    <span className="flex h-[18px] w-full items-center justify-center overflow-hidden">
      <span
        ref={ref}
        // The app's label colours (COLORS.PRIMARY / PRIMARY_DISABLED), not the icons' tint.
        className={clsx(
          'whitespace-nowrap text-[12px] font-medium leading-[18px]',
          active ? 'text-app-primary-800' : 'text-[#B88A8B]',
        )}
      >
        {text}
      </span>
    </span>
  );
}

function TabItem({ item, active }: { item: AccountNavItem; active: boolean }) {
  const Icon = item.icon;
  const TabIcon = item.tabIcon;
  const body = (
    <>
      {/* The app's tab (React Navigation): 5 px padding, a 28 px icon row with a 24 px icon, the label under it. No
          pill behind the active icon: the app only darkens it. */}
      <span className="flex h-7 items-center justify-center">
        {TabIcon ? (
          <TabIcon className="h-6 w-6" active={active} />
        ) : (
          <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
        )}
      </span>
      <TabLabel text={item.label} active={active} />
    </>
  );
  const base = 'flex min-w-0 flex-1 flex-col items-center px-[5px] pt-[5px] font-app';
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
  // The query can change where back goes (schedule from a booking or a plan): read on the client, the path alone
  // decides in the server render. `mounted` is false in that render too.
  const query = useSyncExternalStore(
    noSubscribe,
    () => window.location.search,
    () => null,
  );
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const search = query === null ? null : new URLSearchParams(query);
  const parent = hasOwnBack(pathname) ? null : parentPage(pathname, search);
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <div
      data-account-shell
      // Desktop side padding kept small beside the sidebar (boss, 2026-12-17: the gap after it was too wide); the top
      // bar matches it (landing-header shell:px-6 xl:shell:px-8).
      className="group/shell flex w-full min-w-0 flex-1 px-4 pb-12 lg:px-6 lg:pb-16 xl:px-8"
    >
      {/* The app's own "Nepali kagaz" (PaperBackground, boss 2026-12-16): its paper-bg photo stretched over the
          screen at 45% under a 25% cream veil. A still layer behind everything, like the
          app's screen (one photo can't stretch down a long page; background-attachment: fixed fails on iPhone).
          30 KB, and SiteChrome drops the site's 103 KB texture on these pages. */}
      {/* Under it the app's own base, which differs per screen: most (My Consultations, Remedies, My Payments,
          Settings) leave React Navigation's default #F2F2F2 under the paper, while Home and Astro Connect give
          their Screen a cream background, so the same paper reads yellower there. A page that copies a cream
          screen marks itself with `data-paper-cream` (measured on a phone, 2026-12-18: 8 points of blue apart). */}
      <PaperLayer className="fixed inset-0 -z-10" />
      {/* Desktop: fixed full-height sidebar with its own scroll; the page scrolls beside it. SiteChrome pads by
          --account-sidebar-w and the header turns into the top bar (the `shell` variant, globals.css). */}
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-[var(--account-sidebar-w)] flex-col border-r border-app-primary-100 bg-app-secondary/90 shadow-[6px_0_30px_-18px_rgba(92,56,23,0.35)] backdrop-blur-sm lg:flex"
        aria-label="Account menu"
      >
        {/* The logo goes to the web app's Home (boss, 2026-12-18; it used to go to the landing page). */}
        <Link href={`/${kind}`} className="flex justify-center px-7 pb-4 pt-7" aria-label="Astro Sewa Home">
          <AstroSewaLogo className="h-auto w-[150px] text-app-primary-800" />
        </Link>
        <div
          aria-hidden
          className="mx-4 shrink-0 border-t border-dashed border-app-primary-800/20"
        />
        {/* Desktop has no Profile drawer (boss, 2026-12-17): its profile block and socials live here instead, all in
            one scrolling column under the logo. */}
        <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 [scrollbar-width:thin]">
          {user ? <SidebarProfile user={user} profile={nav.profile} /> : null}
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
                  {kind === 'astrologer' && item.href === ASTROLOGER_SETTINGS_HREF ? (
                    <SidebarSettingsGroup item={item} pathname={pathname} />
                  ) : (
                    <SidebarItem item={item} active={isActive(pathname, item, homeHref)} />
                  )}
                </li>
              ))}
            </ul>
          ))}
          {/* Pinned to the bottom when the column has room to spare. */}
          <div className="mt-auto">
            {kind === 'client' ? (
              // Only on tall screens: on laptops it would push the menu into scrolling.
              <div className="pt-3 [@media(max-height:1180px)]:hidden">
                <SidebarPromo />
              </div>
            ) : null}
            <SidebarSocials />
          </div>
        </nav>
      </aside>

      <main
        data-app-main
        className="mx-auto w-full min-w-0 max-w-[1360px] flex-1 pb-3 pt-2 font-app lg:py-8"
      >
        {/* Only sub-pages get back (it goes up one level): first-level pages have the sidebar on desktop and the
            tabs/drawer on phones, where back would just repeat Home. Pages put it beside their title (BackChevron);
            the old row only shows, once mounted, where none did. */}
        <SubpageBackProvider
          href={parent}
          render={claimed => (parent && mounted && !claimed ? <BackLink href={parent} /> : null)}
        >
          {children}
        </SubpageBackProvider>
      </main>

      <nav
        aria-label="Account tabs"
        // Solid cream like the app's tab bar (no see-through), with its faint top line and shadow.
        // A product page's buy bar takes the tabs' place (the Remedies design; remedy-detail-phone.tsx `data-no-tabs`).
        className="fixed inset-x-0 bottom-0 z-40 border-t-[0.5px] border-[#d8d8d8] bg-app-secondary pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(0,0,0,0.06)] group-has-[[data-no-tabs]]/shell:hidden lg:hidden"
      >
        {/* The app's 49 px bar; the label's line reaches 2 px below it, into the bottom inset when there is one. */}
        <div className="mx-auto flex min-h-[51px] max-w-xl">
          {nav.tabs.map(item => (
            <TabItem key={item.href} item={item} active={isActive(pathname, item, homeHref)} />
          ))}
        </div>
      </nav>
    </div>
  );
}
