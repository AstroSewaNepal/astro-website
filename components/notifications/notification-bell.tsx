'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

import { IncomingCallRinger } from '@/components/call/incoming-call';
import TransparentBellIcon from '@/components/icons/bell';
import { NotificationPopup } from '@/components/notifications/notification-popup';
import { NotificationToasts } from '@/components/notifications/notification-toasts';
import { usePushSync } from '@/hooks/use-push';
import { useUnreadNotifications } from '@/hooks/use-unread-notifications';
import type { PrivateKind } from '@/lib/account/nav';
import { notificationsPagePath, unreadBadge } from '@/lib/notifications/list';

/**
 * Header bell (Figma: maroon circle right of Profile) with the unread count. On desktop it opens a pop-up list under
 * itself (NotificationPopup; boss, 2026-12-22); on phones and tablets, and on the notifications page itself, it
 * opens the notifications page. New notifications also pop up as toasts. Mounted on every page while a client/astrologer is logged in, so it also keeps
 * this browser's web push registered (usePushSync).
 */
export function NotificationBell({
  kind,
  variant = 'circle',
  effects = true,
}: {
  kind: PrivateKind;
  /** circle = desktop header; app = the app's phone header (outline bell, light maroon, red count). */
  variant?: 'circle' | 'app';
  /** Toasts, call ringer and push sync: exactly one mounted bell per page may run them. */
  effects?: boolean;
}) {
  const count = useUnreadNotifications();
  return (
    <>
      <BellLink kind={kind} variant={variant} count={count} />
      {effects ? <BellEffects kind={kind} /> : null}
    </>
  );
}

function BellEffects({ kind }: { kind: PrivateKind }) {
  usePushSync();
  return (
    <>
      {/* Same lifetime as the bell (signed in), and it shares the bell's count check. */}
      <NotificationToasts kind={kind} />
      {/* Rings for consultation calls on any page (it uses the same notification checks). */}
      <IncomingCallRinger kind={kind} />
    </>
  );
}

function BellLink({
  kind,
  variant,
  count,
}: {
  kind: PrivateKind;
  variant: 'circle' | 'app';
  count: number;
}) {
  const badge = unreadBadge(count);
  const href = notificationsPagePath(kind);
  const path = usePathname();
  const here = path === href;

  // Desktop pop-up. Closed by the bell again, a click anywhere else, Escape, and going to another page.
  // Kept as the page it was opened on, so it is closed on every other page without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (next: boolean) => setOpenOn(next ? path : null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenOn(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  if (variant === 'app') {
    return (
      <Link
        href={href}
        aria-current={here ? 'page' : undefined}
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
        className="relative flex shrink-0 items-center justify-center rounded-full p-1 text-app-primary-400 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
      >
        {/* The app's notification-bell.svg */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M18 8.4C18 6.703 17.368 5.075 16.243 3.875C15.118 2.675 13.59 2 12 2C10.41 2 8.882 2.675 7.757 3.875C6.632 5.075 6 6.703 6 8.4C6 15.867 3 18 3 18H21C21 18 18 15.867 18 8.4ZM13.73 21C13.5542 21.3031 13.3018 21.5547 12.9982 21.7295C12.6946 21.9044 12.3504 21.9965 12 21.9965C11.6496 21.9965 11.3054 21.9044 11.0018 21.7295C10.6982 21.5547 10.4458 21.3031 10.27 21"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {badge ? (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-px flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-[1.5px] border-app-secondary bg-[#C70000] px-[3px] font-app text-[10px] font-bold leading-none text-white"
          >
            {badge}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <div ref={box} className="relative shrink-0">
      <Link
        href={href}
        aria-current={here ? 'page' : undefined}
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={event => {
          // A plain click on a desktop-wide screen opens the pop-up. Ctrl/middle click still opens the page in a
          // new tab, and narrower screens (and the notifications page itself) keep the link.
          if (here || event.ctrlKey || event.metaKey || event.shiftKey) return;
          if (!window.matchMedia(DESKTOP).matches) return;
          event.preventDefault();
          setOpen(!open);
        }}
        className={clsx(
          'relative flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-primary text-white lg:h-[44px] lg:w-[44px]',
          'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        )}
      >
        <TransparentBellIcon className="h-[22px] w-[22px] lg:h-6 lg:w-6" />
        {badge ? (
          <span
            aria-hidden
            className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#fbf7ee] bg-[#d92d20] px-1 font-app text-[10px] font-bold leading-none text-white"
          >
            {badge}
          </span>
        ) : null}
      </Link>
      {open ? <NotificationPopup kind={kind} unread={count} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

/** Tailwind's `lg`: where the desktop header and side menu start. */
const DESKTOP = '(min-width: 1024px)';
