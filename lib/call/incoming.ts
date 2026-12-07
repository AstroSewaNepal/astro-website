// "Incoming call" on the web (doc 17 step 4). The app rings with an Android call notification; a web page can only
// ring while it is open, so the page rings itself when it learns of a call from:
//  - the notifications list: the backend saves an "Incoming Call" row for the person being called on every ring
//    (video-call-notification.service.ts), found right away after a web push, every 10 s during a session, and on the
//    bell's minute check otherwise;
//  - the chat socket: the caller's call message ("started") while that chat is open.
// Join opens the booking's chat and starts the call there; Decline only quiets this page (the app's Decline too).

import type { ChatItem, ChatRole } from '@/lib/chat/messages';
import { chatPath } from '@/lib/chat/messages';
import type { UserNotification } from '@/lib/notifications/list';

/** The app's INCOMING_CALL_TIMEOUT_MS: a ring stops after 30 s. */
export const RING_MS = 30_000;
/** How often the notifications are checked while a session is running (no web push needed). */
export const SESSION_CALL_CHECK_MS = 10_000;
/** A call may start a minute before the session (consultation-window.util); watch from a little earlier. */
const WATCH_BEFORE_MS = 2 * 60_000;

export const CALL_NOTIFICATION_TYPE = 'video_call_participant_joined';
/** Window event the chat page sends when the other person's call message arrives over the socket. */
export const INCOMING_CALL_EVENT = 'astrosewa:incoming-call';

export type IncomingCall = {
  /** What one ring is known by (a re-ring is a new key, so it rings again). */
  key: string;
  bookingId: string;
  callType: 'audio' | 'video';
  /** The caller, as far as known. */
  name: string;
  photo?: string | null;
  /** When it started ringing (ms). */
  at: number;
};

const SAFE_ID = /^[\w-]{1,64}$/;

/** "Sita is calling you (video call)" -> "Sita". */
function callerName(body: string): string {
  const i = body.indexOf(' is calling you');
  const name = (i > 0 ? body.slice(0, i) : '').trim();
  return name && name !== 'Someone' ? name : '';
}

/** A notification row that should ring now: an unread "Incoming Call" under 30 s old. Missed-call rows don't. */
export function callFromNotification(n: UserNotification, now: number): IncomingCall | null {
  if (n.type !== CALL_NOTIFICATION_TYPE || n.readAt || n.title !== 'Incoming Call') return null;
  if (n.data?.missed) return null;
  const bookingId = n.data?.connectionScheduleId ?? '';
  if (!SAFE_ID.test(bookingId)) return null;
  const at = new Date(n.createdAt).getTime();
  if (!Number.isFinite(at) || now - at > RING_MS || at - now > RING_MS) return null;
  return {
    key: `n:${n._id}`,
    bookingId,
    callType: n.data?.callType === 'audio' ? 'audio' : 'video',
    name: callerName(n.body),
    at,
  };
}

/** The other person's call message in the open chat: rings while it is still "started" and fresh. */
export function callFromChatItem(
  item: ChatItem,
  bookingId: string,
  partner: { name: string; photo: string | null },
  now: number,
): IncomingCall | null {
  const call = item.call;
  if (!call || item.mine || call.status !== 'started' || call.bookingId !== bookingId) return null;
  const at = item.at.getTime();
  if (!Number.isFinite(at) || now - at > RING_MS) return null;
  return {
    key: `m:${item.id}`,
    bookingId,
    callType: call.callType,
    name: partner.name,
    photo: partner.photo,
    at,
  };
}

/** Join: the booking's chat for this person's side, told to start the call (consultation-chat reads `call`). */
export function joinCallPath(
  call: Pick<IncomingCall, 'bookingId' | 'callType'>,
  role: ChatRole,
): string {
  return `${chatPath(call.bookingId, role)}?call=${call.callType}`;
}

/** The chat page's `?call=` value, or null. */
export function autoCallType(value: string | null | undefined): 'audio' | 'video' | null {
  return value === 'audio' || value === 'video' ? value : null;
}

type Window = { scheduledStartAt: string; scheduledEndAt: string; status?: string };

/**
 * Whether a session is on (or about to start) now, so calls are checked every 10 s, and when that next changes (ms
 * from now; null = not before the bookings are read again).
 */
export function sessionWatch(
  bookings: Window[],
  now: number,
): { on: boolean; nextChange: number | null } {
  let on = false;
  let nextChange: number | null = null;
  const soonest = (ms: number) => {
    if (ms > 0 && (nextChange === null || ms < nextChange)) nextChange = ms;
  };
  for (const b of bookings) {
    if (b.status && !['CONFIRMED', 'PENDING'].includes(String(b.status).toUpperCase())) continue;
    const from = new Date(b.scheduledStartAt).getTime() - WATCH_BEFORE_MS;
    const to = new Date(b.scheduledEndAt).getTime();
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    if (now >= from && now < to) {
      on = true;
      soonest(to - now);
    } else if (now < from) {
      soonest(from - now);
    }
  }
  return { on, nextChange };
}

/** The same browser's other tabs (each has its own ringer): a ring answered or declined in one stops in all. */
const RING_CHANNEL = 'astrosewa-ring';

/** Tell the other tabs this booking's ring is handled (its call opened here, or Decline pressed). */
export function announceRingHandled(bookingId: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(RING_CHANNEL);
  channel.postMessage({ bookingId });
  channel.close();
}

/** Calls back with the booking whose ring another tab handled; returns the unsubscribe. */
export function onRingHandled(handled: (bookingId: string) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(RING_CHANNEL);
  channel.onmessage = (event: MessageEvent<{ bookingId?: unknown }>) => {
    if (typeof event.data?.bookingId === 'string') handled(event.data.bookingId);
  };
  return () => channel.close();
}
