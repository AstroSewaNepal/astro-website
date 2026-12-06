import { describe, expect, it } from 'vitest';

import type { UserNotification } from '@/lib/notifications/list';
import {
  MAX_TOASTS,
  pickToasts,
  TOAST_MAX_AGE_MS,
  toastHiddenOn,
} from '@/lib/notifications/toasts';

const NOW = Date.parse('2026-11-15T10:00:00Z');
const row = (id: string, minsAgo: number, read = false): UserNotification => ({
  _id: id,
  type: 'connection_schedule',
  title: 'Consultation Reminder',
  body: 'Starting soon',
  readAt: read ? new Date(NOW).toISOString() : null,
  createdAt: new Date(NOW - minsAgo * 60_000).toISOString(),
});

describe('pickToasts', () => {
  it('takes as many of the newest unread rows as the count rose', () => {
    const items = [row('a', 0), row('b', 1), row('c', 2)];
    expect(pickToasts(items, 2, new Set(), NOW).map(n => n._id)).toEqual(['a', 'b']);
  });

  it('skips read rows when counting', () => {
    const items = [row('a', 0, true), row('b', 1), row('c', 2)];
    expect(pickToasts(items, 1, new Set(), NOW).map(n => n._id)).toEqual(['b']);
  });

  it('nothing when the count did not rise', () => {
    expect(pickToasts([row('a', 0)], 0, new Set(), NOW)).toEqual([]);
    expect(pickToasts([row('a', 0)], -2, new Set(), NOW)).toEqual([]);
  });

  it('never shows the same id twice (other tabs too)', () => {
    expect(pickToasts([row('a', 0), row('b', 1)], 2, new Set(['a']), NOW).map(n => n._id)).toEqual([
      'b',
    ]);
  });

  it('drops rows older than the age limit', () => {
    const old = TOAST_MAX_AGE_MS / 60_000 + 1;
    expect(pickToasts([row('a', old)], 1, new Set(), NOW)).toEqual([]);
  });

  it('caps a burst', () => {
    const items = Array.from({ length: 8 }, (_, i) => row(`r${i}`, i));
    expect(pickToasts(items, 8, new Set(), NOW)).toHaveLength(MAX_TOASTS);
  });

  it('ignores a bad date', () => {
    expect(pickToasts([{ ...row('a', 0), createdAt: 'nope' }], 1, new Set(), NOW)).toEqual([]);
  });
});

describe('toastHiddenOn', () => {
  it('shows booking news on Home and the lists, where nothing else would say it', () => {
    expect(toastHiddenOn('/astrologer', '/astrologer')).toBe(false);
    expect(toastHiddenOn('/client/consultations', '/client/consultations')).toBe(false);
  });

  it('leaves it out only on the chat it opens', () => {
    expect(toastHiddenOn('/client/consultations/b1', '/client/consultations/b1')).toBe(true);
    expect(toastHiddenOn('/astrologer/consultations/b1', '/astrologer/consultations/b1')).toBe(
      true,
    );
    expect(toastHiddenOn('/astrologer/consultations/b1', '/astrologer/consultations/b2')).toBe(
      false,
    );
    expect(toastHiddenOn('/astrologer/consultations/b1', '/astrologer')).toBe(false);
  });
});
