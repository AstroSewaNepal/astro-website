'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

import { IncomingCallRinger } from '@/components/call/incoming-call';
import TransparentBellIcon from '@/components/icons/bell';
import { NotificationToasts } from '@/components/notifications/notification-toasts';
import { usePushSync } from '@/hooks/use-push';
import { useUnreadNotifications } from '@/hooks/use-unread-notifications';
import type { PrivateKind } from '@/lib/account/nav';
import { notificationsPagePath, unreadBadge } from '@/lib/notifications/list';

/**
 * Header bell (Figma: maroon circle right of Profile) with the unread count; opens the notifications page. New
 * notifications also pop up as toasts. Mounted on every page while a client/astrologer is logged in, so it also keeps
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
  const here = usePathname() === href;

  if (variant === 'app') {
    return (
      <Link
        href={href}
        aria-current={here ? 'page' : undefined}
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
        className="relative -m-1 flex shrink-0 items-center justify-center rounded-full p-1 text-app-primary-400 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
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
            className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-[1.5px] border-app-secondary bg-[#C70000] px-[3px] font-app text-[10px] font-bold leading-none text-white"
          >
            {badge}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <>
      <Link
        href={href}
        aria-current={here ? 'page' : undefined}
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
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
    </>
  );
}
