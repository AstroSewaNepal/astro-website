// Small pure helpers for the go-live page and the host screen (doc 18): the app's wording and rules.

import type { CallPriceOptions, CallSlotPrices, HostQueueEntry, PriceKey } from '@/lib/live/host-api';
import type { HostEndReason, HostJoin } from '@/lib/live/host-session';
import type { LiveCallType } from '@/lib/live/messages';
import { feedItems, formatCountdown, type LiveFeedItem } from '@/lib/live/ui';

export const PRICE_KEYS: PriceKey[] = ['npr', 'inr', 'usd'];
export const PRICE_LABEL: Record<PriceKey, string> = { npr: 'NPR', inr: 'INR', usd: 'USD' };
export const PRICE_SYMBOL: Record<PriceKey, string> = { npr: 'Rs', inr: '₹', usd: '$' };

/** The astrologer's last Custom prices, so a regular price is one tap away next time (the app keeps them too). */
export const LAST_CUSTOM_PRICES_KEY = 'astrosewa.live.lastCustomPrices';

export type CustomPriceInput = Record<PriceKey, string>;
export const EMPTY_PRICE_INPUT: CustomPriceInput = { npr: '', inr: '', usd: '' };

/** 7.5 -> "7.50"; whole amounts stay bare. */
export function formatPriceAmount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** "Rs 400 · ₹375 · $6": one stream's three prices on a line. */
export function pricesLine(prices: CallSlotPrices): string {
  return `Rs ${formatPriceAmount(prices.npr)} · ₹${formatPriceAmount(prices.inr)} · $${formatPriceAmount(prices.usd)}`;
}

/** Why a Custom field can't be used, or null. The same rules as the server and the app's price sheet. */
export function priceFieldProblem(key: PriceKey, raw: string, limits: CallPriceOptions['customLimits']): string | null {
  const text = raw.trim();
  if (!text) return 'Required';
  const pattern = key === 'npr' ? /^\d+$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(text)) return key === 'npr' ? 'Whole number' : 'Up to 2 decimals';
  const value = Number(text);
  const { min, max } = limits[key];
  if (value < min || value > max) return `${min}–${max}`;
  return null;
}

/** The Custom prices as numbers, or null while any field is wrong. */
export function customPrices(input: CustomPriceInput, limits: CallPriceOptions['customLimits']): CallSlotPrices | null {
  if (PRICE_KEYS.some(key => priceFieldProblem(key, input[key], limits))) return null;
  return { npr: Number(input.npr), inr: Number(input.inr), usd: Number(input.usd) };
}

/** Prices read back from storage: three positive numbers, or nothing. */
export function parseSavedPrices(raw: string | null): CustomPriceInput | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<CallSlotPrices>;
    const ok = PRICE_KEYS.every(k => typeof v[k] === 'number' && Number.isFinite(v[k]) && (v[k] as number) > 0);
    return ok ? { npr: String(v.npr), inr: String(v.inr), usd: String(v.usd) } : null;
  } catch {
    return null;
  }
}

const CALL_TYPE_LABELS: Record<LiveCallType, string> = {
  public_video: 'Public Video',
  public_audio: 'Public Audio',
  private_audio: 'Private Audio',
};

export function callTypeLabel(type: LiveCallType): string {
  return CALL_TYPE_LABELS[type];
}

/** The app's host banner: "In public video call with Sita". */
export function hostBannerText(mode: LiveCallType | null, callerName: string | null): string | null {
  if (!mode) return null;
  return `In ${CALL_TYPE_LABELS[mode].toLowerCase()} call with ${callerName?.trim() || 'Caller'}`;
}

/** The number on the Queue button: everyone who has paid and is not on the call yet (waiting or invited). */
export function queueBadgeCount(entries: Pick<HostQueueEntry, 'status'>[] | undefined): number {
  return (entries ?? []).filter(e => e.status === 'waiting' || e.status === 'called').length;
}

export type EndStreamBlock = { reason: string; hint: string };

/** Why the stream can't end yet, or null. The server has the same rule: everyone in the queue has paid. */
export function endStreamBlock(
  entries: Pick<HostQueueEntry, 'status' | 'userName'>[] | undefined,
  isQueueOpen: boolean,
): EndStreamBlock | null {
  const active = entries?.find(e => e.status === 'active');
  const waiting = queueBadgeCount(entries);
  if (!active && waiting === 0) return null;
  const reason = active
    ? `You're in a call with ${active.userName}. End the call first.${
        waiting ? ` ${waiting} more ${waiting === 1 ? 'person is' : 'people are'} waiting.` : ''
      }`
    : waiting === 1
      ? '1 person has paid and is in your queue. Take their call first.'
      : `${waiting} people have paid and are in your queue. Take their calls first.`;
  return {
    reason,
    hint: isQueueOpen
      ? 'Want to finish up? Open Call Queue and turn off "Accept new callers" so no one else can join.'
      : 'Your queue is closed, so no one else can join.',
  };
}

/** Always shown in the host's queue sheet. */
export const QUEUE_END_NOTE = 'You can end the stream only when no one is in this queue.';

/** The app's queue badge (HostQueueSheet). `secondsLeft`: the called person's time to join. */
export function queueStatusLabel(
  entry: Pick<HostQueueEntry, 'status' | 'position' | 'isJoining'>,
  secondsLeft: number | null = null,
): string {
  const called = entry.isJoining ? 'Joining' : 'Called';
  switch (entry.status) {
    case 'active':
      return 'On call';
    case 'called':
      return secondsLeft != null ? `${called} · ${formatCountdown(secondsLeft)} left` : called;
    case 'waiting':
      return `#${entry.position} waiting`;
    default:
      return entry.status;
  }
}

/** Chat, gifts and "X joined" lines in one list, oldest first. */
export function hostFeedItems(
  messages: Parameters<typeof feedItems>[0],
  gifts: Parameters<typeof feedItems>[1],
  joins: HostJoin[],
  hostId: string,
): LiveFeedItem[] {
  const items: LiveFeedItem[] = [
    ...feedItems(messages, gifts, hostId),
    ...joins.map(j => ({ kind: 'join' as const, id: j.id, name: j.name, sentAt: j.sentAt })),
  ];
  return items.sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());
}

/** The server ends a stream by itself when the host stays away this long (HOST_ABSENCE_TIMEOUT_MINUTES). */
export const HOST_AWAY_MINUTES = 12;

export type EndedCopy = { title: string; text: string; canContinue: boolean };

/** What the ended screen says, and whether the stream may still be running. */
export function endedCopy(reason: HostEndReason | null): EndedCopy {
  switch (reason) {
    case 'connection-lost':
      return {
        title: 'Connection lost',
        text: `Your live stream is still running. Come back within ${HOST_AWAY_MINUTES} minutes or it ends by itself.`,
        canContinue: true,
      };
    case 'other-device':
      return {
        title: 'You went live somewhere else',
        text: 'Your stream is now running from another device or tab with this account.',
        canContinue: true,
      };
    case 'room-ended':
      return { title: 'Your live stream has ended', text: 'The stream was closed.', canContinue: false };
    default:
      return { title: 'Your live stream has ended', text: 'Thank you for going live.', canContinue: false };
  }
}
