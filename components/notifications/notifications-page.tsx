'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  type InfiniteData,
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { BellOff, Check, Loader2, Trash2 } from 'lucide-react';

import { useHeaderSearch } from '@/lib/header-search';
import clsx from 'clsx';

import { NotificationTabs } from '@/components/notifications/notification-tabs';
import { NotificationTypeIcon } from '@/components/notifications/notification-type-icon';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useUnreadNotifications } from '@/hooks/use-unread-notifications';
import type { PrivateKind } from '@/lib/account/nav';
import {
  announceNotificationsChanged,
  groupNotificationsByDay,
  notificationHref,
  notificationIcon,
  notificationPagesShifted,
  type NotificationsPageData,
  notificationsPageData,
  notificationsPath,
  notificationTime,
  type UserNotification,
} from '@/lib/notifications/list';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';

type ListData = InfiniteData<NotificationsPageData, number>;
type RowEdit = (n: UserNotification) => UserNotification | null;

/** Both tabs' lists sit under this key. */
const LISTS_KEY = ['notifications', 'list'] as const;
const CHANGE_KEY = ['notifications', 'change'] as const;

/**
 * Notifications page for clients and astrologers: the pushes the app gets (bookings, reminders, calls, live queue,
 * astrologer went live), saved by the backend so web users without push still see them. Tap opens the page the push
 * opens and marks it read.
 */
export function NotificationsPage({ kind }: { kind: PrivateKind }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();

  const [onlyUnread, setOnlyUnread] = useState(false);

  const list = useInfiniteQuery({
    queryKey: [...LISTS_KEY, onlyUnread ? 'unread' : 'all'],
    queryFn: async ({ pageParam }) => {
      const result = await backend.request<UserNotification[]>(
        'GET',
        notificationsPath(pageParam, onlyUnread),
      );
      return notificationsPageData(result.data, pageParam, result.pagination?.total, onlyUnread);
    },
    initialPageParam: 1,
    getNextPageParam: last => last.next,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const items = useMemo(
    () =>
      (list.data?.pages ?? []).flatMap(p => p.items).filter(n => !onlyUnread || !n.readAt),
    [list.data, onlyUnread],
  );
  // The header search narrows the loaded notifications by their words.
  const [searchText, setSearchText] = useState('');
  useHeaderSearch(searchText, setSearchText, 'Search notifications');
  const query = searchText.trim().toLowerCase();
  const matching = useMemo(
    () =>
      query
        ? items.filter(n => `${n.title ?? ''} ${n.body ?? ''}`.toLowerCase().includes(query))
        : items,
    [items, query],
  );
  const groups = useMemo(() => groupNotificationsByDay(matching), [matching]);
  const unreadShown = items.filter(n => !n.readAt).length;
  const anyUnread = unreadShown > 0;

  // New ones arriving while the page is open: the header bell already checks the count once a minute, so the list
  // reloads when that count RISES past what it shows, instead of polling on its own (one request a minute per tab,
  // not two). Only rises: reading/deleting here lowers the list first and the bell a moment later, which must not
  // reload (it would bring back rows the server hasn't marked yet).
  const unread = useUnreadNotifications();
  const lastUnread = useRef(unread);
  useEffect(() => {
    const rose = unread > lastUnread.current;
    lastUnread.current = unread;
    if (rose && !list.isPending && unread > unreadShown) {
      void queryClient.invalidateQueries({ queryKey: LISTS_KEY });
    }
  }, [unread, unreadShown, list.isPending, queryClient]);

  // The other way round: this page loaded rows newer than the bell's last check (e.g. opened by a link, so the header
  // didn't re-check). More unread here than the bell counts = the bell is behind: re-check now, not at its next minute.
  useEffect(() => {
    if (!list.isPending && unreadShown > unread) announceNotificationsChanged();
  }, [unread, unreadShown, list.isPending]);

  /** Changes both tabs' cached rows in place, so the list doesn't jump while the server catches up. */
  const editRows = (edit: RowEdit) =>
    queryClient.setQueriesData<ListData>({ queryKey: LISTS_KEY }, data =>
      data
        ? {
            ...data,
            pages: data.pages.map(p => ({
              ...p,
              items: p.items.map(edit).filter((n): n is UserNotification => n !== null),
            })),
          }
        : data,
    );
  const editCache = async (edit: RowEdit) => {
    // A load already under way would put the old rows back.
    await queryClient.cancelQueries({ queryKey: LISTS_KEY });
    editRows(edit);
  };
  /** Saved: a list that loaded meanwhile can still have the old rows. */
  const afterSave = async (edit: RowEdit) => {
    editRows(edit);
    if (!queryClient.isFetching({ queryKey: LISTS_KEY })) return;
    // Cancelled first: invalidating alone does not restart a list's first load.
    await queryClient.cancelQueries({ queryKey: LISTS_KEY });
    void queryClient.invalidateQueries({ queryKey: LISTS_KEY });
  };
  const now = () => new Date().toISOString();
  const readOne =
    (id: string): RowEdit =>
    n =>
      n._id === id && !n.readAt ? { ...n, readAt: now() } : n;
  const readAll: RowEdit = n => (n.readAt ? n : { ...n, readAt: now() });
  const drop =
    (id: string): RowEdit =>
    n =>
      n._id === id ? null : n;
  const settle = {
    mutationKey: CHANGE_KEY,
    // Server failed: reload the truth. Either way the bell recounts.
    onError: () => void queryClient.invalidateQueries({ queryKey: LISTS_KEY }),
    onSettled: () => announceNotificationsChanged(),
  };

  const markRead = useMutation({
    mutationFn: (id: string) => backend.patch(`/notifications/${id}/read`),
    onMutate: id => editCache(readOne(id)),
    onSuccess: (_, id) => afterSave(readOne(id)),
    ...settle,
  });
  const markAll = useMutation({
    mutationFn: () => backend.patch('/notifications/read-all'),
    onMutate: () => editCache(readAll),
    onSuccess: () => afterSave(readAll),
    ...settle,
  });
  const remove = useMutation({
    mutationFn: (id: string) => backend.delete(`/notifications/${id}`),
    onMutate: id => editCache(drop(id)),
    onSuccess: (_, id) => afterSave(drop(id)),
    ...settle,
  });

  // Infinite scroll, as My Payments. It waits for changes still being saved: their rows would come back.
  const saving = useIsMutating({ mutationKey: CHANGE_KEY }) > 0;
  const shifted = notificationPagesShifted(list.data?.pages ?? [], onlyUnread);
  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetching, isFetchingNextPage, fetchNextPage, refetch } = list;
  useEffect(() => {
    const node = end.current;
    if (!node || !hasNextPage || saving || isFetching) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) void (shifted ? refetch() : fetchNextPage());
      },
      { rootMargin: '400px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, saving, isFetching, shifted, refetch, fetchNextPage, onlyUnread]);

  return (
    <div className="flex w-full flex-col">
      <h1 className="mb-3 text-[28px] font-normal text-primary lg:text-[34px]">Notifications</h1>
      <div className="mb-4 flex min-h-[35px] items-center justify-between gap-2">
        <NotificationTabs onlyUnread={onlyUnread} onChange={setOnlyUnread} />
        {anyUnread ? (
          <button
            type="button"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
            className="flex shrink-0 items-center gap-1 rounded-full border border-primary px-2.5 py-1.5 font-app text-[13px] text-primary hover:bg-primary/[0.06] sm:gap-1.5 sm:px-3.5 sm:text-[14px] disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden />
            Mark all as read
          </button>
        ) : null}
      </div>

      {list.isPending ? (
        <DesignLoading />
      ) : list.isError && items.length === 0 ? (
        <DesignError onRetry={() => void list.refetch()} />
      ) : query && items.length && !matching.length ? (
        <div className="py-16 text-center">
          <p className="font-app text-[17px] text-[#4a1a1a]">No notifications match your search</p>
        </div>
      ) : items.length === 0 && !hasNextPage ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <BellOff className="h-14 w-14 text-primary/60" aria-hidden />
          <p className="font-app text-[17px] text-[#4a1a1a]">
            {onlyUnread ? 'No unread notifications' : 'No notifications yet'}
          </p>
          {onlyUnread ? null : (
            <p className="max-w-sm font-app text-[14px] text-[#6d6d6d]">
              Booking updates, reminders, calls and live alerts will show here.
            </p>
          )}
        </div>
      ) : (
        <>
          {groups.map(group => (
            <section key={group.label} className="mb-2" aria-label={group.label}>
              <h2 className="mb-1 mt-3 text-[20px] font-medium text-primary lg:text-[22px]">
                {group.label}
              </h2>
              <ul>
                {group.items.map(n => (
                  <NotificationRow
                    key={n._id}
                    notification={n}
                    href={notificationHref(n, kind)}
                    onOpen={() => {
                      if (!n.readAt) markRead.mutate(n._id);
                    }}
                    onMarkRead={() => markRead.mutate(n._id)}
                    onDelete={() => remove.mutate(n._id)}
                  />
                ))}
              </ul>
            </section>
          ))}
          <div ref={end} />
          {isFetchingNextPage || items.length === 0 || (shifted && isFetching) ? (
            <Loader2
              className="mx-auto my-6 h-6 w-6 animate-spin text-primary"
              aria-label="Loading"
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function NotificationRow({
  notification: n,
  href,
  onOpen,
  onMarkRead,
  onDelete,
}: {
  notification: UserNotification;
  href: string;
  onOpen: () => void;
  onMarkRead: () => void;
  onDelete: () => void;
}) {
  const unread = !n.readAt;
  const icon = notificationIcon(n);
  return (
    <li className="flex items-start gap-2 border-b border-dashed border-[#BE7B71]/60 py-3 font-app last:border-b-0">
      <Link href={href} onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-3 lg:gap-4">
        <NotificationTypeIcon icon={icon} video={n.data?.callType !== 'audio'} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span
              className={clsx(
                'min-w-0 line-clamp-2 break-words text-[17px] leading-snug lg:text-[19px]',
                unread ? 'font-semibold text-primary' : 'text-[#4a1a1a]',
              )}
            >
              {unread ? (
                <span
                  className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#d92d20] align-middle"
                  aria-hidden
                />
              ) : null}
              {n.title}
              {unread ? <span className="sr-only"> (unread)</span> : null}
            </span>
            <span className="shrink-0 text-[12px] text-[#6d6d6d] lg:text-[13px]">
              {notificationTime(n.createdAt)}
            </span>
          </span>
          <span className="mt-0.5 block text-[14px] leading-snug text-[#6d5a50] lg:text-[15px]">
            {n.body}
          </span>
        </span>
      </Link>
      {/* Phones: one above the other, so the text keeps its width. */}
      <span className="flex shrink-0 flex-col items-center gap-1.5 pt-0.5 sm:flex-row">
        {unread ? (
          <button
            type="button"
            onClick={onMarkRead}
            aria-label={`Mark "${n.title}" as read`}
            title="Mark as read"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white hover:opacity-90"
          >
            <Check className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete "${n.title}"`}
          title="Delete"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#fbe4e2] text-[#b3261e] hover:bg-[#f6d2ce]"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </span>
    </li>
  );
}
