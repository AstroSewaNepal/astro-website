import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bookedDestination, clearBookLater, noteBookLater } from '@/lib/live/book-later';

const store = new Map<string, string>();
const rooms = (...ids: string[]) => ({
  get: vi.fn(async () => ({ rooms: ids.map(astrologerId => ({ astrologerId })) })),
});

beforeEach(() => {
  store.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('bookedDestination', () => {
  it('goes to the fallback, without asking, when Book Later was not used', async () => {
    const backend = rooms('a1');
    expect(await bookedDestination(backend as never, '/client/consultations')).toBe(
      '/client/consultations',
    );
    expect(backend.get).not.toHaveBeenCalled();
  });

  it('returns to the stream while the astrologer is still live, once', async () => {
    noteBookLater('a1');
    expect(await bookedDestination(rooms('a1') as never, '/client/consultations')).toBe('/live/a1');
    expect(await bookedDestination(rooms('a1') as never, '/client/consultations')).toBe(
      '/client/consultations',
    );
  });

  it('falls back when the stream has ended', async () => {
    noteBookLater('a1');
    expect(await bookedDestination(rooms('other') as never, '/client/consultations')).toBe(
      '/client/consultations',
    );
  });

  it('falls back when the rooms cannot be read', async () => {
    noteBookLater('a1');
    const backend = { get: vi.fn(async () => Promise.reject(new Error('offline'))) };
    expect(await bookedDestination(backend as never, '/client/consultations')).toBe(
      '/client/consultations',
    );
  });

  it('ignores a note older than 30 minutes and a cleared one', async () => {
    vi.useFakeTimers();
    noteBookLater('a1');
    vi.advanceTimersByTime(31 * 60 * 1000);
    expect(await bookedDestination(rooms('a1') as never, '/x')).toBe('/x');
    vi.useRealTimers();
    noteBookLater('a1');
    clearBookLater();
    expect(await bookedDestination(rooms('a1') as never, '/x')).toBe('/x');
  });
});
