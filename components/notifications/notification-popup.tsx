'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BellOff, Check, Loader2 } from 'lucide-react';
import clsx from 'clsx';

import { NotificationTypeIcon } from '@/components/notifications/notification-type-icon';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { PrivateKind } from '@/lib/account/nav';
import {
  announceNotificationsChanged,
  groupNotificationsByDay,
  notificationHref,
  notificationIcon,
  notificationsPagePath,
  notificationsPath,
  notificationTime,
  type UserNotification,
} from '@/lib/notifications/list';

/**
 * The desktop bell's pop-up (boss, 2026-12-22: like Facebook's): the newest notifications in a box under the bell,
 * scrolling inside it, without leaving the page. "See all" opens the notifications page (search, delete, the older
 * ones). A row opens what its push opens and is marked read. The bell closes it again, and so do a click anywhere
 * else and Escape (notification-bell.tsx). Phones and tablets have no pop-up: their bell opens the page.
 */
export function NotificationPopup({
  kind,
  unread,
  onClose,
}: {
  kind: PrivateKind;
  /** The bell's unread count: when it changes while the box is open, the list is read again. */
  unread: number;
  onClose: () => void;
}) {
  const backend = useBackendClient();
  const [items, setItems] = useState<UserNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  // Our own read/mark-all lowers the count a moment later: that change must not reload over what is shown.
  const ownChange = useRef(false);

  const load = useCallback(
    () =>
      backend.request<UserNotification[]>('GET', notificationsPath(1)).then(
        result => {
          setItems(Array.isArray(result.data) ? result.data : []);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [backend],
  );

  useEffect(() => {
    if (ownChange.current) {
      ownChange.current = false;
      return;
    }
    void load();
  }, [load, unread]);

  const markRead = (id: string) => {
    ownChange.current = true;
    const now = new Date().toISOString();
    setItems(rows => rows?.map(n => (n._id === id && !n.readAt ? { ...n, readAt: now } : n)) ?? rows);
    void backend
      .patch(`/notifications/${id}/read`)
      .catch(() => undefined)
      .finally(announceNotificationsChanged);
  };
  const markAll = () => {
    ownChange.current = true;
    const now = new Date().toISOString();
    setItems(rows => rows?.map(n => (n.readAt ? n : { ...n, readAt: now })) ?? rows);
    void backend
      .patch('/notifications/read-all')
      .catch(() => undefined)
      .finally(announceNotificationsChanged);
  };

  const shown = (items ?? []).filter(n => !onlyUnread || !n.readAt);
  const groups = groupNotificationsByDay(shown);
  const anyUnread = (items ?? []).some(n => !n.readAt);

  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className="absolute right-0 top-full z-50 mt-3 flex max-h-[min(620px,calc(100dvh-110px))] w-[420px] flex-col overflow-hidden rounded-2xl border border-app-primary-100 bg-app-secondary font-app shadow-[0_18px_40px_-18px_rgba(66,14,8,0.55)]"
    >
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
        <h2 className="text-[22px] font-semibold leading-7 text-app-primary-800">Notifications</h2>
        <Link
          href={notificationsPagePath(kind)}
          onClick={onClose}
          className="shrink-0 rounded-full px-2 py-1 text-[14px] font-semibold text-app-primary-700 hover:bg-app-primary-800/[0.07]"
        >
          See all
        </Link>
      </div>
      <div className="flex items-center justify-between gap-3 border-b border-app-primary-100 px-4 pb-3">
        <div className="flex gap-1.5">
          <Tab on={!onlyUnread} onClick={() => setOnlyUnread(false)}>
            All
          </Tab>
          <Tab on={onlyUnread} onClick={() => setOnlyUnread(true)}>
            Unread
          </Tab>
        </div>
        {anyUnread ? (
          <button
            type="button"
            onClick={markAll}
            className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[13px] font-medium text-app-primary-700 hover:bg-app-primary-800/[0.07]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden />
            Mark all as read
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {items === null && !failed ? (
          <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-app-primary-800" aria-label="Loading" />
        ) : items === null ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="text-[15px] text-app-neutral-700">Could not load your notifications.</p>
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-full border border-app-primary-800 px-4 py-1.5 text-[14px] font-medium text-app-primary-800 hover:bg-app-primary-800/[0.07]"
            >
              Try again
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <BellOff className="h-10 w-10 text-app-primary-400" aria-hidden />
            <p className="text-[15px] text-app-neutral-700">
              {onlyUnread ? 'No unread notifications' : 'No notifications yet'}
            </p>
          </div>
        ) : (
          groups.map(group => (
            <section key={group.label} aria-label={group.label}>
              <h3 className="px-2 pb-1 pt-3 text-[15px] font-semibold text-app-primary-800">{group.label}</h3>
              <ul>
                {group.items.map(n => (
                  <li key={n._id}>
                    <Link
                      href={notificationHref(n, kind)}
                      onClick={() => {
                        if (!n.readAt) markRead(n._id);
                        onClose();
                      }}
                      className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-app-primary-800/[0.06]"
                    >
                      <span className="origin-top-left scale-[0.83] [margin:0_-8px_-8px_0]">
                        <NotificationTypeIcon icon={notificationIcon(n)} video={n.data?.callType !== 'audio'} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={clsx(
                            'block break-words text-[15px] leading-5',
                            n.readAt ? 'text-app-neutral-700' : 'font-semibold text-app-primary-800',
                          )}
                        >
                          {n.title}
                          {n.readAt ? null : <span className="sr-only"> (unread)</span>}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block break-words text-[13px] leading-[18px] text-app-neutral-600">
                          {n.body}
                        </span>
                        <span
                          className={clsx(
                            'mt-0.5 block text-[12px] leading-4',
                            n.readAt ? 'text-app-neutral-500' : 'font-semibold text-app-primary-700',
                          )}
                        >
                          {notificationTime(n.createdAt)}
                        </span>
                      </span>
                      {n.readAt ? null : (
                        <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-app-primary-800" aria-hidden />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

function Tab({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        'rounded-full px-3 py-1 text-[14px] font-semibold',
        on ? 'bg-app-primary-800 text-app-secondary' : 'text-app-primary-800 hover:bg-app-primary-800/[0.07]',
      )}
    >
      {children}
    </button>
  );
}
