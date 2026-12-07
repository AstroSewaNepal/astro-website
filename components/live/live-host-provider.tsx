'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';

import { HostStore, isHostLive } from '@/lib/live/host-store';

const Host = createContext<HostStore | null>(null);

// The small window and everything behind it load only once an astrologer has a stream open.
const LiveHostRuntime = dynamic(() => import('@/components/live/live-host-runtime'), { ssr: false });

/**
 * Holds an astrologer's live stream above every page (root layout, next to the call provider): moving to another
 * page of the site keeps the stream running, shown in a small window (doc 18). The go-live page makes the session;
 * this only keeps it. For everyone else it holds nothing.
 */
export function LiveHostProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => new HostStore());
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
    const onPageHide = () => void store.getSnapshot().session?.leave();
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [store]);

  return (
    <Host.Provider value={store}>
      {children}
      {open ? <LiveHostRuntime store={store} /> : null}
    </Host.Provider>
  );
}

/** This tab has a stream running right now (for labels elsewhere on the site, like Home's Live card). */
export function useHostLive(): boolean {
  const store = useHostStore();
  return useSyncExternalStore(
    store.subscribe,
    () => isHostLive(store.getSnapshot().state),
    () => false,
  );
}

export function useHostStore(): HostStore {
  const store = useContext(Host);
  if (!store) throw new Error('useHostStore needs a LiveHostProvider (root layout)');
  return store;
}
