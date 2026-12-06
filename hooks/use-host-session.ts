'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { useBackendClient } from '@/hooks/use-backend-client';
import { createLiveKitLiveRoom, createLiveKitTracks } from '@/lib/call/livekit-room';
import { takeCallLock } from '@/lib/call/tab-lock';
import { liveErrorText } from '@/lib/live/api';
import { liveHostApi } from '@/lib/live/host-api';
import { HostSession, type HostState } from '@/lib/live/host-session';

type Snapshot = { session: HostSession | null; state: HostState | null };
const EMPTY: Snapshot = { session: null, state: null };

/** Holds the page's one host session outside React (as hooks/use-live-session.ts does for viewers). */
class HostStore {
  private snapshot: Snapshot = EMPTY;
  private readonly listeners = new Set<() => void>();
  private unsubscribe: (() => void) | null = null;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  open(session: HostSession) {
    this.close();
    this.unsubscribe = session.subscribe(() => this.publish(session));
    this.publish(session);
  }

  close() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    // Leaving never ends the stream: it keeps running on the server and can be continued (doc 18, decision A).
    const old = this.snapshot.session;
    if (old) void old.leave();
    this.snapshot = EMPTY;
    this.emit();
  }

  private publish(session: HostSession) {
    if (this.snapshot.session !== session && this.snapshot.session) return;
    this.snapshot = { session, state: session.getState() };
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

/**
 * The host session of the go-live page: made when the page opens and left when it goes. `again` bumps to start over
 * after a stream ended or the connection was lost (a tap = one new session, never a retry loop).
 */
export function useHostSession(me: { id: string; name: string }, again = 0): Snapshot {
  const backend = useBackendClient();
  const [current] = useState(() => new HostStore());

  useEffect(() => {
    const session = new HostSession({
      me,
      api: liveHostApi(backend),
      createRoom: createLiveKitLiveRoom,
      createTracks: createLiveKitTracks,
      describeError: liveErrorText,
      takeCallLock,
    });
    current.open(session);
    // Closing or reloading the tab: leave the room at once instead of after LiveKit's timeout.
    const onPageHide = () => void session.leave();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      current.close();
    };
    // `me` is the signed-in astrologer (stable for the page).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id, backend, current, again]);

  return useSyncExternalStore(current.subscribe, current.getSnapshot, () => EMPTY);
}
