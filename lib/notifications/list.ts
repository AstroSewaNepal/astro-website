import { ACCOUNT_HOME } from '@/lib/auth/account';
import type { PrivateKind } from '@/lib/account/nav';
import { livePath } from '@/lib/live/feed';
import { astrologerConsultationsPath } from '@/lib/astrologer/consultations';

/** One saved notification (backend `GET /notifications`): the pushes the app gets, kept 90 days. */
export type UserNotification = {
  _id: string;
  /** The push's data.type: connection_schedule, video_call_participant_joined, live_queue, astro_went_live. */
  type: string;
  title: string;
  body: string;
  data?: Record<string, string> | null;
  readAt: string | null;
  createdAt: string;
};

export const NOTIFICATIONS_PAGE_SIZE = 20;

export const notificationsPath = (page: number, onlyUnread = false) =>
  `/notifications?page=${page}&limit=${NOTIFICATIONS_PAGE_SIZE}${onlyUnread ? '&unread=true' : ''}`;

/** Next page number, or undefined when the last page is loaded. */
export function nextNotificationsPage(
  page: number,
  received: number,
  total: number | undefined,
): number | undefined {
  if (received < NOTIFICATIONS_PAGE_SIZE) return undefined;
  if (typeof total === 'number' && page * NOTIFICATIONS_PAGE_SIZE >= total) return undefined;
  return page + 1;
}

/** One loaded page: `loaded` is how many rows it came with, `items` what is left of them after edits here. */
export type NotificationsPageData = {
  items: UserNotification[];
  loaded: number;
  next: number | undefined;
};

/** A server reply as a list page. An older server ignores the unread filter, so read rows are dropped here too. */
export function notificationsPageData(
  data: unknown,
  page: number,
  total: number | undefined,
  onlyUnread: boolean,
): NotificationsPageData {
  const rows: UserNotification[] = Array.isArray(data) ? data : [];
  const items = onlyUnread ? rows.filter(n => !n.readAt) : rows;
  return { items, loaded: items.length, next: nextNotificationsPage(page, rows.length, total) };
}

/**
 * True when rows left this list since it loaded (deleted, or read on the Unread tab). The server counts pages from
 * the top, so the next page would skip as many rows: the loaded pages have to be read again first.
 */
export function notificationPagesShifted(
  pages: NotificationsPageData[],
  onlyUnread: boolean,
): boolean {
  return pages.some(
    p => p.items.length < p.loaded || (onlyUnread && p.items.some(n => n.readAt)),
  );
}

/** Header bell + the list page tell each other about changes (read, delete) through this window event. */
export const NOTIFICATIONS_CHANGED_EVENT = 'astrosewa:notifications-changed';

export function announceNotificationsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

/** Someone bought the astrologer's subscription plan (backend SUBSCRIPTION_PURCHASED_NOTIFICATION). */
export const SUBSCRIPTION_PURCHASED_TYPE = 'subscription_purchased';

/** A client sent the astrologer a gift from their profile (backend GIFT_RECEIVED_NOTIFICATION); data.paid 'true'|'false'. */
export const GIFT_RECEIVED_TYPE = 'gift_received';

/** Booking news (new, moved, cancelled, reminders) is saved and pushed with this type. */
export const BOOKING_NOTIFICATION_TYPE = 'connection_schedule';

/**
 * Booking news arrived (push or the bell's check): pages that list bookings re-read them (hooks/use-booking-news).
 * A window event, since the bell sits outside the pages' query clients.
 */
export const BOOKINGS_CHANGED_EVENT = 'astrosewa:bookings-changed';

export function announceBookingsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(BOOKINGS_CHANGED_EVENT));
}

export const notificationsPagePath = (kind: PrivateKind) => `/${kind}/notifications`;

const ID = /^[a-f0-9]{24}$/i;
const id = (value: string | undefined) => (value && ID.test(value) ? value : null);

/**
 * Where a tap goes, copied from the app's getNavigationUrl (doc 09). The astrologer side has no consultations/chat
 * pages yet (doc 17), so those go to the astrologer home like the app's booking taps. Live + queue open that
 * astrologer's stream (`/live/<id>`); guests hit login first via /notification-open.
 */
export function notificationHref(
  n: Pick<UserNotification, 'type' | 'data'>,
  kind: PrivateKind,
): string {
  const data = n.data ?? {};
  const home = ACCOUNT_HOME[kind];
  switch (n.type) {
    case 'connection_schedule': {
      // Reminder pushes ("starts in 15 minutes", "has started") open that consultation's chat; other booking news
      // (and saved list rows, which carry no reminderMinutes) the list, or the astrologer's Home (their upcoming
      // bookings are there, like the app).
      const booking = data.reminderMinutes !== undefined ? id(data.connectionScheduleId) : null;
      if (kind !== 'client') return booking ? `/astrologer/consultations/${booking}` : home;
      return booking ? `/client/consultations/${booking}` : '/client/consultations';
    }
    case 'video_call_participant_joined':
    case 'chat_message': {
      const booking = id(data.connectionScheduleId);
      if (kind !== 'client') return booking ? `/astrologer/consultations/${booking}` : home;
      return booking ? `/client/consultations/${booking}` : '/client/consultations';
    }
    case 'live_queue':
    case 'astro_went_live': {
      const astrologer = id(data.astrologerId);
      return astrologer ? livePath(astrologer) : home;
    }
    case SUBSCRIPTION_PURCHASED_TYPE:
      // A client bought the astrologer's plan: their Subscriptions tab lists it.
      return kind === 'client' ? home : astrologerConsultationsPath('subscriptions');
    case GIFT_RECEIVED_TYPE:
      // A paid gift shows in the astrologer's earnings; a free one has no page of its own.
      return kind === 'astrologer' && data.paid === 'true' ? '/astrologer/earnings' : home;
    default:
      return home;
  }
}

export type NotificationIcon = 'booking' | 'reminder' | 'call' | 'live' | 'queue' | 'other';

export function notificationIcon(n: Pick<UserNotification, 'type' | 'title'>): NotificationIcon {
  switch (n.type) {
    case 'connection_schedule':
      return n.title.toLowerCase().includes('reminder') ? 'reminder' : 'booking';
    case SUBSCRIPTION_PURCHASED_TYPE:
      return 'booking';
    case 'video_call_participant_joined':
      return 'call';
    case 'astro_went_live':
      return 'live';
    case 'live_queue':
      return 'queue';
    default:
      return 'other';
  }
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const DAY_MS = 24 * 60 * 60 * 1000;

/** Section a notification falls in, in the viewer's local time: Today, Yesterday, This Week, Earlier. */
export function notificationDayGroup(createdAt: string, now: Date = new Date()): string {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return 'Earlier';
  // Rounded: a DST change makes a day 23 or 25 h long.
  const days = Math.round((startOfDay(now).getTime() - startOfDay(at).getTime()) / DAY_MS);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This Week';
  return 'Earlier';
}

/** Consecutive items under their day heading (the list is newest first, so each heading appears once). */
export function groupNotificationsByDay<T extends Pick<UserNotification, 'createdAt'>>(
  items: T[],
  now: Date = new Date(),
): { label: string; items: T[] }[] {
  const groups: { label: string; items: T[] }[] = [];
  for (const item of items) {
    const label = notificationDayGroup(item.createdAt, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** Time on the row: just the time for Today/Yesterday, weekday this week, date before that. */
export function notificationTime(createdAt: string, now: Date = new Date()): string {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return '';
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const group = notificationDayGroup(createdAt, now);
  if (group === 'Today' || group === 'Yesterday') return time;
  if (group === 'This Week')
    return `${at.toLocaleDateString('en-US', { weekday: 'short' })}, ${time}`;
  const sameYear = at.getFullYear() === now.getFullYear();
  return at.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** Badge text: nothing at 0, 9+ above 9 (the badge is small). */
export function unreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  return count > 9 ? '9+' : String(Math.floor(count));
}
