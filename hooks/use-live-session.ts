'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { useViewerStore } from '@/components/live/live-viewer-provider';
import { useBackendClient } from '@/hooks/use-backend-client';
import { createLiveKitLiveRoom, createLiveKitTracks } from '@/lib/call/livekit-room';
import { takeCallLock } from '@/lib/call/tab-lock';
import { liveApi, liveErrorText, type LiveRoomSummary } from '@/lib/live/api';
import { LiveSession } from '@/lib/live/session';
import { isMyLiveCall, NO_VIEWER, type ViewerSnapshot } from '@/lib/live/viewer-store';

/**
 * The live page's side of the viewer session. The session itself lives above the pages (LiveViewerProvider), so a
 * paid caller keeps the call on other pages; this makes one for the stream on screen, or picks up the running one
 * when the person comes back to it. Changing stream (swipe) ends the old session and opens a new one in the same
 * mounted page, so the video elements never remount. `again` bumps to rejoin after a lost connection (a tap = one
 * new session, never a retry loop).
 */
export function useLiveSession(
  astrologerId: string,
  room: LiveRoomSummary | null,
  me: { id: string; name: string },
  countryCode: string | null,
  again = 0,
): ViewerSnapshot {
  const backend = useBackendClient();
  const store = useViewerStore();

  // On screen: the small window steps aside. Leaving keeps a call and leaves the room otherwise (ViewerStore).
  // A session that ended while away (connection lost mid-call) is not shown again: this page starts a fresh one,
  // which offers "Rejoin your call" when the slot is still mine.
  useEffect(() => {
    if (store.getSnapshot().state?.phase === 'ended') store.close();
    return store.showPage();
  }, [store]);

  const latestRoom = useRef(room);
  useEffect(() => {
    latestRoom.current = room;
  });

  const roomId = room?.roomId ?? null;
  useEffect(() => {
    const held = store.getSnapshot();
    const heldFor = held.room?.astrologerId ?? null;
    const heldAlive = !!held.session && held.state?.phase !== 'ended';
    // Back on the stream whose session is still running (a call kept while on other pages): use it.
    if (heldAlive && heldFor === astrologerId && (!roomId || held.room?.roomId === roomId)) return;
    const target = latestRoom.current;
    if (!target || target.roomId !== roomId) {
      // Not known yet (or no longer live): let go of another stream's session, never of my running call.
      if (held.session && heldFor !== astrologerId && !isMyLiveCall(held.state)) store.close();
      return;
    }
    store.open(
      new LiveSession({
        roomId: target.roomId,
        roomName: target.roomName,
        astrologerId: target.astrologerId,
        me,
        countryCode,
        api: liveApi(backend),
        createRoom: createLiveKitLiveRoom,
        createTracks: createLiveKitTracks,
        describeError: liveErrorText,
        takeCallLock,
      }),
      target,
    );
    // `me` is the signed-in person (stable for the page); a later country goes through setCountry below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [astrologerId, roomId, me.id, backend, store, again]);

  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => NO_VIEWER);
  useEffect(() => {
    snapshot.session?.setCountry(countryCode);
  }, [snapshot.session, countryCode]);
  return snapshot;
}
