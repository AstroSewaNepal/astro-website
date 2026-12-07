import { describe, expect, it, vi } from 'vitest';

import type { HostSession, HostState } from '@/lib/live/host-session';
import { HostStore, isHostLive } from '@/lib/live/host-store';

/** Just enough of a session for the store: a phase that can change, and leave(). */
function fakeSession(phase: HostState['phase'] = 'preview') {
  const listeners = new Set<() => void>();
  let state = { phase } as HostState;
  const leave = vi.fn(async () => {});
  const session = {
    getState: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    leave,
  } as unknown as HostSession;
  return {
    session,
    leave,
    to: (next: HostState['phase']) => {
      state = { ...state, phase: next };
      for (const l of listeners) l();
    },
    listeners,
  };
}

describe('host store', () => {
  it('knows which phases are a running stream', () => {
    expect(isHostLive(null)).toBe(false);
    expect(isHostLive({ phase: 'preview' })).toBe(false);
    expect(isHostLive({ phase: 'starting' })).toBe(false);
    expect(isHostLive({ phase: 'live' })).toBe(true);
    expect(isHostLive({ phase: 'reconnecting' })).toBe(true);
    expect(isHostLive({ phase: 'ending' })).toBe(true);
    expect(isHostLive({ phase: 'ended' })).toBe(false);
  });

  it('follows the session and tells its listeners', () => {
    const store = new HostStore();
    const seen = vi.fn();
    store.subscribe(seen);
    const s = fakeSession();
    store.open(s.session);
    expect(store.getSnapshot().state?.phase).toBe('preview');
    s.to('live');
    expect(store.getSnapshot().state?.phase).toBe('live');
    expect(seen).toHaveBeenCalled();
  });

  it('keeps a running stream when the go-live page goes, for the small window', () => {
    const store = new HostStore();
    const gone = store.showPage();
    const s = fakeSession();
    store.open(s.session);
    s.to('live');
    expect(store.getSnapshot().pageShown).toBe(true);
    gone();
    expect(store.getSnapshot().session).toBe(s.session);
    expect(store.getSnapshot().pageShown).toBe(false);
    expect(s.leave).not.toHaveBeenCalled();
    // Back on the page: the same session, nothing left or made again.
    store.showPage();
    expect(store.getSnapshot().session).toBe(s.session);
    expect(store.getSnapshot().pageShown).toBe(true);
  });

  it('lets go of a camera preview when the page goes', () => {
    const store = new HostStore();
    const gone = store.showPage();
    const s = fakeSession('preview');
    store.open(s.session);
    gone();
    expect(store.getSnapshot().session).toBeNull();
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(s.listeners.size).toBe(0);
  });

  it('lets go of an ended stream when the page goes, but keeps one that ended elsewhere until it is seen', () => {
    const store = new HostStore();
    const gone = store.showPage();
    const s = fakeSession('live');
    store.open(s.session);
    gone();
    s.to('ended');
    // Ended while another page was open: still here, so the small window can say so.
    expect(store.getSnapshot().state?.phase).toBe('ended');
    const goneAgain = store.showPage();
    goneAgain();
    expect(store.getSnapshot().session).toBeNull();
  });

  it('a page mounted twice counts once it is really gone', () => {
    const store = new HostStore();
    const first = store.showPage();
    const second = store.showPage();
    const s = fakeSession('preview');
    store.open(s.session);
    first();
    first();
    expect(store.getSnapshot().session).toBe(s.session);
    second();
    expect(store.getSnapshot().session).toBeNull();
  });

  it("a new session takes the old one's place", () => {
    const store = new HostStore();
    const a = fakeSession('live');
    const b = fakeSession('preview');
    store.open(a.session);
    store.open(b.session);
    expect(a.leave).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().session).toBe(b.session);
    // The old one's late news changes nothing.
    a.to('ended');
    expect(store.getSnapshot().state?.phase).toBe('preview');
  });

  it('close leaves the room and says so', () => {
    const store = new HostStore();
    const seen = vi.fn();
    const s = fakeSession('live');
    store.open(s.session);
    store.subscribe(seen);
    store.close();
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().session).toBeNull();
    expect(seen).toHaveBeenCalled();
  });
});
