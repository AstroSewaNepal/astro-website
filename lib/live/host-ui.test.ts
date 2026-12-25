import { describe, expect, it } from 'vitest';

import {
  customPrices,
  endedCopy,
  endStreamBlock,
  formatPriceAmount,
  hostBannerText,
  hostFeedItems,
  parseSavedPrices,
  priceFieldProblem,
  pricesLine,
  queueBadgeCount,
  queueStatusLabel,
} from '@/lib/live/host-ui';

const LIMITS = { npr: { min: 400, max: 10000 }, inr: { min: 375, max: 10000 }, usd: { min: 6, max: 150 } };

describe('ending the stream', () => {
  const p = (status: 'active' | 'called' | 'waiting' | 'completed', userName = 'Sita') => ({ status, userName });

  it('is free with nobody in the queue, or before the queue is known', () => {
    expect(endStreamBlock([], true)).toBeNull();
    expect(endStreamBlock([p('completed')], true)).toBeNull();
    expect(endStreamBlock(undefined, true)).toBeNull();
  });

  it('waits for the call, and says who else is there', () => {
    expect(endStreamBlock([p('active')], true)?.reason).toBe("You're in a call with Sita. End the call first.");
    expect(endStreamBlock([p('active'), p('waiting', 'Ram')], true)?.reason).toMatch(/1 more person is waiting\.$/);
  });

  it('waits for people called or waiting', () => {
    expect(endStreamBlock([p('called')], true)?.reason).toMatch(/^1 person has paid/);
    expect(endStreamBlock([p('called'), p('waiting')], true)?.reason).toMatch(/^2 people have paid/);
  });

  it('points to the queue switch only while the queue is open', () => {
    expect(endStreamBlock([p('waiting')], true)?.hint).toContain('Accept new callers');
    expect(endStreamBlock([p('waiting')], false)?.hint).toContain('Your queue is closed');
  });
});

describe('live call prices', () => {
  it('shows amounts like the app', () => {
    expect(formatPriceAmount(400)).toBe('400');
    expect(formatPriceAmount(7.5)).toBe('7.50');
    expect(pricesLine({ npr: 500, inr: 468.75, usd: 7.5 })).toBe('Rs 500 · ₹468.75 · $7.50');
  });

  it('checks a custom field the way the server does', () => {
    expect(priceFieldProblem('npr', '', LIMITS)).toBe('Required');
    expect(priceFieldProblem('npr', '450.5', LIMITS)).toBe('Whole number');
    expect(priceFieldProblem('usd', '6.123', LIMITS)).toBe('Up to 2 decimals');
    expect(priceFieldProblem('npr', '399', LIMITS)).toBe('400–10000');
    expect(priceFieldProblem('usd', '151', LIMITS)).toBe('6–150');
    expect(priceFieldProblem('inr', '375.5', LIMITS)).toBeNull();
    expect(priceFieldProblem('npr', ' 400 ', LIMITS)).toBeNull();
  });

  it('gives the three prices only when every field is right', () => {
    expect(customPrices({ npr: '450', inr: '420', usd: '7.5' }, LIMITS)).toEqual({ npr: 450, inr: 420, usd: 7.5 });
    expect(customPrices({ npr: '450', inr: '', usd: '7.5' }, LIMITS)).toBeNull();
  });

  it('reads remembered prices back and ignores anything else', () => {
    expect(parseSavedPrices('{"npr":450,"inr":420,"usd":7.5}')).toEqual({ npr: '450', inr: '420', usd: '7.5' });
    expect(parseSavedPrices('{"npr":450}')).toBeNull();
    expect(parseSavedPrices('not json')).toBeNull();
    expect(parseSavedPrices(null)).toBeNull();
  });
});

describe('host screen wording', () => {
  it('names the call and the caller', () => {
    expect(hostBannerText('public_video', 'Sita')).toBe('In public video call with Sita');
    expect(hostBannerText('private_audio', null)).toBe('In private audio call with Caller');
    expect(hostBannerText(null, 'Sita')).toBeNull();
  });

  it('labels queue entries like the app', () => {
    expect(queueStatusLabel({ status: 'active', position: 1 })).toBe('On call');
    expect(queueStatusLabel({ status: 'called', position: 1, secondsRemaining: 42 })).toBe('Called · 0:42 left');
    expect(queueStatusLabel({ status: 'called', position: 1, secondsRemaining: 118 })).toBe('Called · 1:58 left');
    expect(queueStatusLabel({ status: 'called', position: 1 })).toBe('Called');
    expect(queueStatusLabel({ status: 'waiting', position: 3 })).toBe('#3 waiting');
  });

  it('counts invited callers on the Queue button, not the one on the call', () => {
    expect(queueBadgeCount([{ status: 'called' }])).toBe(1);
    expect(queueBadgeCount([{ status: 'active' }, { status: 'called' }, { status: 'waiting' }, { status: 'waiting' }])).toBe(3);
    expect(queueBadgeCount([{ status: 'active' }])).toBe(0);
    expect(queueBadgeCount(undefined)).toBe(0);
  });

  it('puts chat, gifts and joins in time order', () => {
    const items = hostFeedItems(
      [{ messageId: 'm1', senderId: 'astro', senderName: 'Guru Dev', text: 'Welcome', sentAt: '2026-12-06T10:00:02Z' }],
      [{ id: 'g1', senderName: 'Sita Sharma', giftTitle: 'Rose', sentAt: '2026-12-06T10:00:03Z' }],
      [{ id: 'j1', name: 'Sita', sentAt: '2026-12-06T10:00:01Z' }],
      'astro',
    );
    expect(items.map(i => i.kind)).toEqual(['join', 'comment', 'gift']);
    expect(items[1]).toMatchObject({ kind: 'comment', isHost: true, name: 'Guru' });
  });

  it('offers to continue only when the stream may still be running', () => {
    expect(endedCopy('connection-lost').canContinue).toBe(true);
    expect(endedCopy('other-device').canContinue).toBe(true);
    expect(endedCopy('ended').canContinue).toBe(false);
    expect(endedCopy('room-ended').canContinue).toBe(false);
  });
});
