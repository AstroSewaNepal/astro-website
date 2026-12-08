import { describe, expect, it, vi } from 'vitest';

import type { LiveRoomSummary } from '@/lib/live/api';
import type { LiveSession, LiveState } from '@/lib/live/session';
import { isMyLiveCall, ViewerStore } from '@/lib/live/viewer-store';

const ROOM = { roomId: 'r1', roomName: 'room-1', astrologerId: 'a1', astrologerName: 'Asha' } as LiveRoomSummary;

type Partial = Pick<LiveState, 'phase' | 'me' | 'resumeNeeded'>;

/** Just enough of a session for the store: a state that can change, start() and end(). */
function fakeSession(phase: LiveState['phase'] = 'watching') {
  const listeners = new Set<() => void>();
  let state = { phase, me: null, resumeNeeded: false } as unknown as LiveState;
  const end = vi.fn(async () => {});
  const start = vi.fn(async () => {});
  const session = {
    getState: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    start,
    end,
  } as unknown as LiveSession;
  return {
    session,
    end,
    start,
    to: (next: Partial['phase'], extra: Omit<globalThis.Partial<LiveState>, 'phase'> = {}) => {
      state = { ...state, ...extra, phase: next };
      for (const l of listeners) l();
    },
  };
}

const active = { status: 'active', position: null, callType: 'public_video', queueId: 'q1', turnExpiresAt: null } as const;

describe('viewer store', () => {
  it('knows which states are my call', () => {
    expect(isMyLiveCall(null)).toBe(false);
    expect(isMyLiveCall({ phase: 'watching', me: null, resumeNeeded: false })).toBe(false);
    expect(isMyLiveCall({ phase: 'joining-call', me: null, resumeNeeded: false })).toBe(true);
    expect(isMyLiveCall({ phase: 'in-call', me: active, resumeNeeded: false })).toBe(true);
    // A dropped connection during my call is still my call; a passive viewer's is not.
    expect(isMyLiveCall({ phase: 'reconnecting', me: active, resumeNeeded: false })).toBe(true);
    expect(isMyLiveCall({ phase: 'reconnecting', me: null, resumeNeeded: false })).toBe(false);
    // My slot after a reload, waiting for the tap: not a call yet.
    expect(isMyLiveCall({ phase: 'watching', me: active, resumeNeeded: true })).toBe(false);
    expect(isMyLiveCall({ phase: 'ended', me: active, resumeNeeded: false })).toBe(false);
  });

  it('starts the session it holds and follows it', () => {
    const store = new ViewerStore();
    const seen = vi.fn();
    store.subscribe(seen);
    const s = fakeSession('idle');
    store.open(s.session, ROOM);
    expect(s.start).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().room).toBe(ROOM);
    s.to('watching');
    expect(store.getSnapshot().state?.phase).toBe('watching');
    expect(seen).toHaveBeenCalled();
  });

  it('a passive viewer leaving the page leaves the room', () => {
    const store = new ViewerStore();
    const gone = store.showPage();
    const s = fakeSession('watching');
    store.open(s.session, ROOM);
    gone();
    expect(s.end).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().session).toBeNull();
  });

  it('keeps my call when the page goes, for the small window', () => {
    const store = new ViewerStore();
    const gone = store.showPage();
    const s = fakeSession('watching');
    store.open(s.session, ROOM);
    s.to('in-call', { me: active });
    expect(store.getSnapshot().pageShown).toBe(true);
    gone();
    expect(s.end).not.toHaveBeenCalled();
    expect(store.getSnapshot().session).toBe(s.session);
    expect(store.getSnapshot().pageShown).toBe(false);
    // Back on the page: the same session, shown there.
    const goneAgain = store.showPage();
    expect(store.getSnapshot().pageShown).toBe(true);
    expect(store.getSnapshot().session).toBe(s.session);
    goneAgain();
  });

  it('counts the page while it is briefly mounted twice', () => {
    const store = new ViewerStore();
    const first = store.showPage();
    const s = fakeSession('watching');
    store.open(s.session, ROOM);
    const second = store.showPage();
    first();
    first();
    expect(s.end).not.toHaveBeenCalled();
    second();
    expect(s.end).toHaveBeenCalledTimes(1);
  });

  it('a new session (swipe) ends the old one, and an old one no longer speaks', () => {
    const store = new ViewerStore();
    const a = fakeSession('watching');
    const b = fakeSession('idle');
    store.open(a.session, ROOM);
    store.open(b.session, { ...ROOM, roomId: 'r2', astrologerId: 'a2' });
    expect(a.end).toHaveBeenCalledTimes(1);
    a.to('ended');
    expect(store.getSnapshot().session).toBe(b.session);
    expect(store.getSnapshot().state?.phase).toBe('idle');
  });
});
