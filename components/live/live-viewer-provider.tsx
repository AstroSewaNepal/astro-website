'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';

import { isMyLiveCall, ViewerStore } from '@/lib/live/viewer-store';

const Viewer = createContext<ViewerStore | null>(null);

// The caller's small window and everything behind it load only once someone opens a stream.
const LiveCallerRuntime = dynamic(() => import('@/components/live/live-caller-runtime'), { ssr: false });

/**
 * Holds a viewer's live session above every page (root layout, next to the host's): a paid caller who moves to
 * another page of the site keeps the call, shown in a small window (doc 18, "Small window while live"). The live page
 * makes the session; this only keeps it. A passive viewer who leaves the page leaves the room, as before.
 */
export function LiveViewerProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => new ViewerStore());
  const open = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().session !== null,
    () => false,
  );

  // Logged out: nothing of the stream stays in this tab.
  const { status } = useSession();
  useEffect(() => {
    if (status === 'unauthenticated') store.close();
  }, [status, store]);

  // Closing or reloading the tab: leave the room at once instead of after LiveKit's timeout.
  useEffect(() => {
    const onPageHide = () => void store.getSnapshot().session?.end();
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [store]);

  return (
    <Viewer.Provider value={store}>
      {children}
      {open ? <LiveCallerRuntime store={store} /> : null}
    </Viewer.Provider>
  );
}

export function useViewerStore(): ViewerStore {
  const store = useContext(Viewer);
  if (!store) throw new Error('useViewerStore needs a LiveViewerProvider (root layout)');
  return store;
}

/** The astrologer whose stream I am on a call in right now, or null (the live page goes back to that stream). */
export function useMyLiveCallStream(): string | null {
  const store = useViewerStore();
  return useSyncExternalStore(
    store.subscribe,
    () => {
      const { state, room } = store.getSnapshot();
      return isMyLiveCall(state) ? (room?.astrologerId ?? null) : null;
    },
    () => null,
  );
}
