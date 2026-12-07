import { describe, expect, it } from 'vitest';

import {
  announceRingHandled,
  onRingHandled,
  autoCallType,
  callFromChatItem,
  callFromNotification,
  joinCallPath,
  sessionWatch,
} from './incoming';
import type { ChatItem } from '@/lib/chat/messages';
import type { UserNotification } from '@/lib/notifications/list';

const NOW = Date.parse('2026-12-05T06:30:00Z');

function row(over: Partial<UserNotification> = {}): UserNotification {
  return {
    _id: 'n1',
    type: 'video_call_participant_joined',
    title: 'Incoming Call',
    body: 'Sita is calling you (video call)',
    data: { connectionScheduleId: 'b1', callType: 'video', roomName: 'call-a-b' },
    readAt: null,
    createdAt: new Date(NOW - 5_000).toISOString(),
    ...over,
  };
}

describe('callFromNotification', () => {
  it('rings for a fresh unread incoming call', () => {
    expect(callFromNotification(row(), NOW)).toEqual({
      key: 'n:n1',
      bookingId: 'b1',
      callType: 'video',
      name: 'Sita',
      at: NOW - 5_000,
    });
    expect(
      callFromNotification(row({ data: { connectionScheduleId: 'b1', callType: 'audio' } }), NOW)
        ?.callType,
    ).toBe('audio');
  });

  it('stays quiet for old, read, missed or other rows', () => {
    expect(
      callFromNotification(row({ createdAt: new Date(NOW - 31_000).toISOString() }), NOW),
    ).toBeNull();
    expect(callFromNotification(row({ readAt: new Date(NOW).toISOString() }), NOW)).toBeNull();
    expect(callFromNotification(row({ title: 'Missed Call' }), NOW)).toBeNull();
    expect(
      callFromNotification(row({ data: { connectionScheduleId: 'b1', missed: 'true' } }), NOW),
    ).toBeNull();
    expect(callFromNotification(row({ type: 'chat_message' }), NOW)).toBeNull();
  });

  it('never takes a booking id that is not a plain id', () => {
    expect(callFromNotification(row({ data: { connectionScheduleId: '../x' } }), NOW)).toBeNull();
    expect(callFromNotification(row({ data: {} }), NOW)).toBeNull();
  });

  it('leaves the name empty when the backend did not know it', () => {
    expect(
      callFromNotification(row({ body: 'Someone is calling you (voice call)' }), NOW)?.name,
    ).toBe('');
  });
});

describe('callFromChatItem', () => {
  const item = (over: Partial<ChatItem> = {}): ChatItem => ({
    id: 'm1',
    text: '',
    image: null,
    at: new Date(NOW - 2_000),
    mine: false,
    call: { callType: 'audio', status: 'started', bookingId: 'b1', answered: false },
    ...over,
  });
  const partner = { name: 'Ram', photo: null };

  it("rings for the other person's new call in this booking", () => {
    expect(callFromChatItem(item(), 'b1', partner, NOW)).toMatchObject({
      key: 'm:m1',
      bookingId: 'b1',
      callType: 'audio',
      name: 'Ram',
    });
  });

  it('not for my own call, an answered or ended one, another booking or an old one', () => {
    expect(callFromChatItem(item({ mine: true }), 'b1', partner, NOW)).toBeNull();
    expect(
      callFromChatItem(
        item({ call: { callType: 'audio', status: 'ongoing', bookingId: 'b1', answered: true } }),
        'b1',
        partner,
        NOW,
      ),
    ).toBeNull();
    expect(callFromChatItem(item(), 'b2', partner, NOW)).toBeNull();
    expect(callFromChatItem(item({ at: new Date(NOW - 60_000) }), 'b1', partner, NOW)).toBeNull();
    expect(callFromChatItem(item({ call: undefined }), 'b1', partner, NOW)).toBeNull();
  });
});

describe('join path', () => {
  it("opens the chat on the person's side with the call type", () => {
    expect(joinCallPath({ bookingId: 'b1', callType: 'video' }, 'astrologer')).toBe(
      '/astrologer/consultations/b1?call=video',
    );
    expect(joinCallPath({ bookingId: 'b1', callType: 'audio' }, 'client')).toBe(
      '/client/consultations/b1?call=audio',
    );
  });

  it('reads only audio or video back', () => {
    expect(autoCallType('audio')).toBe('audio');
    expect(autoCallType('video')).toBe('video');
    expect(autoCallType('x')).toBeNull();
    expect(autoCallType(null)).toBeNull();
  });
});

describe('sessionWatch', () => {
  const at = (min: number) => new Date(NOW + min * 60_000).toISOString();

  it('is on from two minutes before a session to its end', () => {
    expect(sessionWatch([{ scheduledStartAt: at(1), scheduledEndAt: at(16) }], NOW)).toEqual({
      on: true,
      nextChange: 16 * 60_000,
    });
    expect(
      sessionWatch([{ scheduledStartAt: at(-5), scheduledEndAt: at(10), status: 'CONFIRMED' }], NOW)
        .on,
    ).toBe(true);
  });

  it('is off otherwise, and says when the next session starts being watched', () => {
    expect(sessionWatch([{ scheduledStartAt: at(10), scheduledEndAt: at(25) }], NOW)).toEqual({
      on: false,
      nextChange: 8 * 60_000,
    });
    expect(sessionWatch([], NOW)).toEqual({ on: false, nextChange: null });
    expect(sessionWatch([{ scheduledStartAt: at(-30), scheduledEndAt: at(-15) }], NOW).on).toBe(
      false,
    );
  });

  it('skips cancelled and completed bookings', () => {
    expect(
      sessionWatch([{ scheduledStartAt: at(-1), scheduledEndAt: at(10), status: 'CANCELLED' }], NOW)
        .on,
    ).toBe(false);
    expect(
      sessionWatch([{ scheduledStartAt: at(-1), scheduledEndAt: at(10), status: 'COMPLETED' }], NOW)
        .on,
    ).toBe(false);
  });
});

describe('ring handled in another tab', () => {
  it('reaches the other tabs with the booking id', async () => {
    const got = new Promise<string>(resolve => {
      const stop = onRingHandled(id => {
        stop();
        resolve(id);
      });
    });
    announceRingHandled('booking-1');
    await expect(got).resolves.toBe('booking-1');
  });
});
