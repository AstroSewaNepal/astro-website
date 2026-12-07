import { describe, expect, it } from 'vitest';

import type { LiveRoomSummary } from '@/lib/live/api';
import { callBannerText, countdownTone, feedItems, formatCountdown, MAX_VIDEO_ZOOM, neighbours, swipeDirection, videoZoom } from '@/lib/live/ui';

const room = (id: string): LiveRoomSummary => ({
  roomId: `r-${id}`,
  roomName: `live-${id}`,
  astrologerId: id,
  startedAt: '2026-11-16T10:00:00Z',
  viewerCount: 0,
});

describe('live viewer helpers', () => {
  it('banner wording is the app', () => {
    expect(callBannerText(null, 'Soni', 'viewer')).toBeNull();
    expect(callBannerText('public_video', 'Soni Lamichhane', 'viewer')).toBe('In public video call with Soni Lamichhane');
    expect(callBannerText('public_audio', '  ', 'viewer')).toBe('In public audio call with Caller');
    expect(callBannerText('private_audio', 'Soni', 'viewer')).toBe('Private audio call in progress');
    expect(callBannerText('private_audio', null, 'caller')).toBe('In private audio call');
  });

  it('countdown text and tone', () => {
    expect(formatCountdown(605)).toBe('10:05');
    expect(formatCountdown(-3)).toBe('0:00');
    expect(countdownTone(600)).toBe('normal');
    expect(countdownTone(299)).toBe('warning');
    expect(countdownTone(60)).toBe('urgent');
  });

  it('fills the area with a picture of a similar shape', () => {
    // A phone camera on a phone screen: fills, a sliver cut off.
    expect(videoZoom(720, 1280, 390, 844)).toBeCloseTo(1.217, 2);
    // The same camera in half the screen during a call: still fills, no thin bars at the sides.
    expect(videoZoom(360, 640, 390, 422)).toBeCloseTo(1.643, 2);
    // Same shape: nothing to do.
    expect(videoZoom(1280, 720, 640, 360)).toBe(1);
  });

  it('stops enlarging a very different picture at the limit', () => {
    // A laptop camera on a phone screen, and a phone camera in a wide window.
    expect(videoZoom(1280, 720, 390, 844)).toBe(MAX_VIDEO_ZOOM);
    expect(videoZoom(720, 1280, 960, 470)).toBe(MAX_VIDEO_ZOOM);
  });

  it('leaves the video alone until both sizes are known', () => {
    expect(videoZoom(0, 0, 390, 844)).toBe(1);
    expect(videoZoom(1280, 720, 0, 0)).toBe(1);
  });

  it('neighbours do not wrap', () => {
    const rooms = [room('a'), room('b'), room('c')];
    expect(neighbours(rooms, 'a')).toMatchObject({ prev: null, next: { astrologerId: 'b' }, index: 0 });
    expect(neighbours(rooms, 'b')).toMatchObject({ prev: { astrologerId: 'a' }, next: { astrologerId: 'c' } });
    expect(neighbours(rooms, 'c')).toMatchObject({ prev: { astrologerId: 'b' }, next: null, index: 2 });
    expect(neighbours(rooms, 'zz')).toEqual({ prev: null, next: null, index: -1 });
  });

  it('swipe needs a clear, quick vertical move', () => {
    const at = (x: number, y: number, t: number) => ({ x, y, t });
    expect(swipeDirection(at(100, 500, 0), at(105, 380, 300))).toBe('up');
    expect(swipeDirection(at(100, 300, 0), at(90, 420, 300))).toBe('down');
    expect(swipeDirection(at(100, 500, 0), at(100, 460, 300))).toBeNull();
    expect(swipeDirection(at(100, 500, 0), at(300, 380, 300))).toBeNull();
    expect(swipeDirection(at(100, 500, 0), at(100, 300, 1200))).toBeNull();
  });

  it('feed merges comments and gifts by time, host flagged', () => {
    const items = feedItems(
      [
        { messageId: 'm2', senderId: 'astro', senderName: 'Rowisee Sharma', text: 'namaste', sentAt: '2026-11-16T10:00:02Z' },
        { messageId: 'm1', senderId: 'v', senderName: 'Aisha K', text: 'hi', sentAt: '2026-11-16T10:00:00Z' },
      ],
      [{ id: 'g1', senderName: 'Jhena', giftTitle: 'Rose', sentAt: '2026-11-16T10:00:01Z' }],
      'astro',
    );
    expect(items.map(i => i.id)).toEqual(['m1', 'g1', 'm2']);
    expect(items[2]).toMatchObject({ kind: 'comment', name: 'Rowisee', isHost: true });
    expect(items[0]).toMatchObject({ name: 'Aisha', isHost: false });
  });
});
