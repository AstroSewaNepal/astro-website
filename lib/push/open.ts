// Tapping a web push opens /notification-open (public/push-sw.js builds the link). The service worker can't tell a
// client from an astrologer, so this route reads the login and sends them where the notifications page would.
import { ACCOUNT_HOME, accountKind, safeReturnPath } from '@/lib/auth/account';
import { notificationHref } from '@/lib/notifications/list';
import { CALL_NOTIFICATION_TYPE, autoCallType } from '@/lib/call/incoming';

export const NOTIFICATION_OPEN_PATH = '/notification-open';

/**
 * The push data keys the link carries (same list as public/push-sw.js), plus `fresh=1` when the tap opened a new
 * window (no AstroSewa window was open).
 */
export const OPEN_KEYS = [
  'type',
  'connectionScheduleId',
  'astrologerId',
  'notificationUserRole',
  'reminderMinutes',
  // A call push: its tap joins the call, like the app's ring (the chat reads ?call=).
  'callType',
  // gift_received: a paid gift opens the astrologer's earnings.
  'paid',
  'fresh',
] as const;

/** Account home's "open this page on top of me" parameter (components/push/open-on-top.tsx). */
export const THEN_PARAM = 'then';

/** My Consultations: a reminder push opens the chat on top of it, so Back lands on the list (boss, 2026-12-01). */
export const CLIENT_CONSULTATIONS_PATH = '/client/consultations';

/** Pages that open ?then=<page> on top of themselves: account home, plus My Consultations for clients. */
export function openOnTopBases(home: string, kind: 'client' | 'astrologer'): string[] {
  return kind === 'client' ? [home, CLIENT_CONSULTATIONS_PATH] : [home];
}

const SAFE = /^[\w-]{1,64}$/;

/** Only the known keys with short plain values: the link comes from a push, but the route treats it as untrusted. */
export function readOpenParams(params: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of OPEN_KEYS) {
    const value = params.get(key);
    if (value && SAFE.test(value)) out[key] = value;
  }
  return out;
}

/**
 * Where the tap goes: the same page as the notifications list row. Logged out (or an admin login) -> the sign-in page,
 * which comes back here afterwards.
 */
export function notificationOpenTarget(
  params: URLSearchParams,
  roles: string[] | null | undefined,
): string {
  const data = readOpenParams(params);
  const kind = accountKind(roles);
  if (kind === 'client' || kind === 'astrologer') {
    const { type = '', fresh, callType, ...rest } = data;
    const chat = notificationHref({ type, data: rest }, kind);
    const call = type === CALL_NOTIFICATION_TYPE ? autoCallType(callType) : null;
    const target = call && /\/consultations\/[\w-]+$/.test(chat) ? `${chat}?call=${call}` : chat;
    const home = ACCOUNT_HOME[kind];
    // A consultation reminder opens its chat on top of My Consultations (new window or not), like the app.
    if (rest.reminderMinutes !== undefined && target.startsWith(`${CLIENT_CONSULTATIONS_PATH}/`)) {
      return `${CLIENT_CONSULTATIONS_PATH}?${THEN_PARAM}=${encodeURIComponent(target)}`;
    }
    // A new window has no history: Back on the page would close it (and drop a call). Land on home, which opens the
    // page on top of itself, so Back goes home instead, like the app.
    if (fresh === '1' && target !== home)
      return `${home}?${THEN_PARAM}=${encodeURIComponent(target)}`;
    return target;
  }
  const back = new URLSearchParams(data);
  const login = new URLSearchParams({
    callbackUrl: `${NOTIFICATION_OPEN_PATH}?${back.toString()}`,
  });
  if (data.notificationUserRole === 'ASTROLOGER') login.set('role', 'astrologer');
  return `/login?${login.toString()}`;
}

/** The page account home should open on top of itself, or null (only same-site paths, never /notification-open). */
export function openOnTopTarget(value: string | null): string | null {
  if (!value) return null;
  const path = safeReturnPath(value, '');
  if (!path || path.startsWith(NOTIFICATION_OPEN_PATH)) return null;
  return path;
}
