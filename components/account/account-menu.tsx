'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Pencil, X } from 'lucide-react';
import clsx from 'clsx';

import { LogoutIcon } from '@/components/account/app-icons';
import { SignOutButton } from '@/components/account/onboarding/sign-out-button';
import { AstroChakraImage } from '@/components/images';
import { SOCIALS } from '@/components/pages/landing/footer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerMe } from '@/lib/account/astrologer-onboarding';
import {
  ACCOUNT_NAV,
  LANDING_NAV_ITEM,
  type AccountNavItem,
  type PrivateKind,
} from '@/lib/account/nav';
import { ME_QUERY_KEY } from '@/lib/account/profile';
import { EnsureQueryProvider } from '@/providers/ensure-query-provider';

type AccountUser = { name?: string | null; email?: string | null; image?: string | null };

function UserAvatar({
  user,
  className,
  fallbackClassName = 'bg-white text-sm',
}: {
  user: AccountUser;
  className?: string;
  fallbackClassName?: string;
}) {
  return (
    <Avatar className={className}>
      <AvatarImage src={user.image ?? ''} alt="" />
      <AvatarFallback className={clsx('font-app font-semibold text-primary', fallbackClassName)}>
        {user.name?.charAt(0).toUpperCase() ?? '?'}
      </AvatarFallback>
    </Avatar>
  );
}

function DrawerItem({
  item,
  active,
  onNavigate,
}: {
  item: AccountNavItem;
  active: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  const base =
    'group flex items-center gap-3.5 rounded-2xl px-3 py-2.5 font-app text-[16px] transition-colors';
  const body = (
    <>
      <span
        className={clsx(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
          active ? 'bg-white/15' : 'bg-app-primary-800/[0.07]',
        )}
      >
        <Icon className="h-[19px] w-[19px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="flex-1">{item.label}</span>
      {item.soon ? (
        <span className="text-xs text-app-neutral-500">Soon</span>
      ) : (
        <ChevronRight
          className={clsx(
            'h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5',
            active ? 'text-white/80' : 'text-app-primary-800/40',
          )}
          aria-hidden
        />
      )}
    </>
  );
  if (item.soon) {
    return (
      <span aria-disabled className={clsx(base, 'text-app-primary-800/45')}>
        {body}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        base,
        active
          ? 'bg-primary font-semibold text-white'
          : 'text-app-primary-900 hover:bg-app-primary-800/[0.06]',
      )}
    >
      {body}
    </Link>
  );
}

/**
 * Header "Profile" button for clients and astrologers; opens the app's drawer as a side sheet: the profile card,
 * the menu, and the app's "Find us at" links. Phones: from the left like the app; desktop: from the right, next to
 * the button. An astrologer who is not approved yet (sign-up form, under review, switched off) gets only Landing Page
 * and Sign out: every astrologer page shows the onboarding screen until approval (AstrologerGate).
 *
 * Signed in, the header's hamburger opens this drawer too, through `drawer` (open state held by the header). On
 * public pages (landing, blogs...) `profileGoesHome` makes Profile a plain link to the account's home
 * (boss, 2026-12-16).
 */
export type AccountMenuProps = {
  kind: PrivateKind;
  user: AccountUser;
  drawer?: { open: boolean; onOpenChange: (open: boolean) => void };
  profileGoesHome?: boolean;
};

export function AccountMenu({ kind, user, ...rest }: AccountMenuProps) {
  if (kind === 'client') return <Drawer kind={kind} user={user} limited={false} {...rest} />;
  // The header also sits on public pages, which have no query client.
  return (
    <EnsureQueryProvider>
      <AstrologerMenu user={user} {...rest} />
    </EnsureQueryProvider>
  );
}

function AstrologerMenu({ user, ...rest }: Omit<AccountMenuProps, 'kind'>) {
  const backend = useBackendClient();
  // Same query as the gate, so account pages read it from the cache.
  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<AstrologerMe>('/users/me'),
  });
  // Until we know, the short menu: no flash of pages that would only show the onboarding screen.
  const approved = !!me.data?.astrologerDetails?.isAstrologerActive;
  return <Drawer kind="astrologer" user={user} limited={!approved} {...rest} />;
}

const PROFILE_BUTTON_CLASS =
  'flex h-[40px] items-center gap-2 rounded-3xl border border-solid border-primary bg-primary py-2 pl-[14px] pr-[6px] text-white lg:h-[44px] lg:pl-[18px]';

function Drawer({
  kind,
  user,
  limited,
  drawer,
  profileGoesHome = false,
}: {
  kind: PrivateKind;
  user: AccountUser;
  limited: boolean;
  drawer?: AccountMenuProps['drawer'];
  profileGoesHome?: boolean;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = drawer ? drawer.open : ownOpen;
  const setOpen = drawer ? drawer.onOpenChange : setOwnOpen;
  const pathname = usePathname() ?? '';
  const nav = ACCOUNT_NAV[kind];
  const close = () => setOpen(false);
  const homeHref = nav.tabs[0].href;
  // Home lights up only on itself (every account page sits under it).
  const isActive = (href: string) =>
    pathname === href || (href !== homeHref && pathname.startsWith(`${href}/`));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      {profileGoesHome ? (
        <Link href={homeHref} className={PROFILE_BUTTON_CLASS} style={{ borderWidth: '0.36px' }}>
          <span className="font-mukta text-sm leading-7 md:text-lg lg:text-xl">Profile</span>
          <UserAvatar user={user} className="h-7 w-7 lg:h-8 lg:w-8" />
        </Link>
      ) : (
        <DialogPrimitive.Trigger className={PROFILE_BUTTON_CLASS} style={{ borderWidth: '0.36px' }}>
          <span className="font-mukta text-sm leading-7 md:text-lg lg:text-xl">Profile</span>
          <UserAvatar user={user} className="h-7 w-7 lg:h-8 lg:w-8" />
        </DialogPrimitive.Trigger>
      )}

      <DialogPrimitive.Portal>
        {/* Same motion as the header's hamburger menu: light dim, 300 ms slide (globals.css). */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-app-primary-950/30 data-[state=closed]:animate-[drawer-fade-out_300ms_ease-out] data-[state=open]:animate-[drawer-fade-in_300ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={clsx(
            'fixed inset-y-0 left-0 z-[71] flex w-[86vw] max-w-[340px] flex-col overflow-y-auto rounded-r-[28px] bg-app-secondary px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_20px_60px_-20px_rgba(42,10,5,0.55)] outline-none',
            'data-[state=closed]:animate-[drawer-out_300ms_ease-out] data-[state=open]:animate-[drawer-in_300ms_ease-out] motion-reduce:animate-none',
            'lg:left-auto lg:right-0 lg:max-w-[360px] lg:rounded-l-[28px] lg:rounded-r-none lg:[--drawer-from:100%]',
          )}
        >
          <div className="flex shrink-0 items-center justify-between px-1">
            <DialogPrimitive.Title className="font-app text-[22px] font-bold text-app-primary-800">
              Profile
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-app-primary-800/10 text-app-primary-800 outline-none transition-colors hover:bg-app-primary-800/15 focus-visible:ring-2 focus-visible:ring-app-primary-800"
            >
              <X className="h-[18px] w-[18px]" />
            </DialogPrimitive.Close>
          </div>

          {/* Profile card: the app's centred avatar, name, email and edit button, on the brand maroon. */}
          <div className="relative mt-4 shrink-0 overflow-hidden rounded-[24px] bg-primary px-5 pb-5 pt-6 text-center text-white shadow-[0_16px_32px_-20px_rgba(63,5,6,0.9)]">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 bg-app-accent-400 opacity-[0.16] [mask-repeat:no-repeat] [mask-size:contain]"
              style={{ maskImage: `url(${AstroChakraImage.src})` }}
            />
            <UserAvatar
              user={user}
              className="relative mx-auto h-[80px] w-[80px] ring-4 ring-white/25"
              fallbackClassName="bg-app-secondary text-[28px]"
            />
            <p className="relative mt-3 truncate font-app text-[18px] font-bold">{user.name}</p>
            <p className="relative truncate font-app text-[13px] text-white/70">{user.email}</p>
            {limited ? null : (
              <Link
                href={nav.profile.href}
                onClick={close}
                className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 font-app text-[14px] font-semibold text-primary transition-colors hover:bg-app-secondary"
              >
                {nav.profile.label}
                <Pencil className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
          </div>

          <nav className="mt-3 shrink-0">
            {(limited ? [[LANDING_NAV_ITEM]] : nav.drawer).map((group, i) => (
              <ul
                key={i}
                className={clsx(
                  'flex flex-col gap-0.5 py-2',
                  i > 0 && 'border-t border-dashed border-app-primary-800/20',
                )}
              >
                {group.map(item => (
                  <li key={item.href}>
                    <DrawerItem item={item} active={isActive(item.href)} onNavigate={close} />
                  </li>
                ))}
              </ul>
            ))}
            {limited ? (
              <SignOutButton
                renderTrigger={openConfirm => (
                  <button
                    type="button"
                    onClick={openConfirm}
                    className="group flex w-full items-center gap-3.5 rounded-2xl px-3 py-2.5 text-left font-app text-[16px] text-app-primary-900 transition-colors hover:bg-app-primary-800/[0.06]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-app-primary-800/[0.07]">
                      <LogoutIcon className="h-[19px] w-[19px]" />
                    </span>
                    <span className="flex-1">Sign out</span>
                  </button>
                )}
              />
            ) : null}
          </nav>

          {/* Sign out lives in Settings (both kinds), like the app; before approval there is no Settings, so it is here. */}

          <div className="mt-auto shrink-0 px-1 pt-5">
            <p className="font-app text-[15px] font-bold text-app-primary-800">Find us at</p>
            <ul className="mt-2.5 flex flex-wrap gap-2.5">
              {SOCIALS.map(s => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-[0_4px_10px_-6px_rgba(92,56,23,0.5)] transition-transform hover:-translate-y-0.5"
                  >
                    <Image src={s.logo} alt="" className="h-5 w-5 object-contain" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
