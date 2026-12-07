'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { useHostStore } from '@/components/live/live-host-provider';
import { useBackendClient } from '@/hooks/use-backend-client';
import { createLiveKitLiveRoom, createLiveKitTracks } from '@/lib/call/livekit-room';
import { takeCallLock } from '@/lib/call/tab-lock';
import { liveErrorText } from '@/lib/live/api';
import { liveHostApi } from '@/lib/live/host-api';
import { HostSession } from '@/lib/live/host-session';
import { NO_HOST, type HostSnapshot } from '@/lib/live/host-store';

/**
 * The go-live page's side of the host session. The session itself lives above the pages (LiveHostProvider): this
 * makes one when the page opens and none is there, and picks up the running one when the astrologer comes back from
 * another page. Leaving the page keeps a running stream and lets go of a preview or an ended stream (HostStore).
 * `startOver` begins again after a stream ended or the connection was lost (a tap = one new session, never a loop).
 */
export function useHostSession(me: { id: string; name: string }): HostSnapshot & { startOver: () => void } {
  const backend = useBackendClient();
  const store = useHostStore();
  const [again, setAgain] = useState(0);

  useEffect(() => {
    const gone = store.showPage();
    if (!store.getSnapshot().session) {
      store.open(
        new HostSession({
          me,
          api: liveHostApi(backend),
          createRoom: createLiveKitLiveRoom,
          createTracks: createLiveKitTracks,
          describeError: liveErrorText,
          takeCallLock,
        }),
      );
    }
    return gone;
    // `me` is the signed-in astrologer (stable for the page).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id, backend, store, again]);

  const startOver = useCallback(() => {
    store.close();
    setAgain(n => n + 1);
  }, [store]);

  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => NO_HOST);
  return { ...snapshot, startOver };
}
