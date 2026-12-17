'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * The phone header's search (boss, 2026-12-16): the magnifier opens a back arrow + search box in the header bar on
 * every page, like the app's Astro Connect. A page with its own list search hands it to the header with
 * useHeaderSearch, and hides its full-width box on phones; pages without one search astrologers.
 */
export type HeaderSearchTarget = {
  /** The page's current search text (opens the bar on arrival when not empty). */
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
};

type Entry = HeaderSearchTarget & { owner: symbol };

let current: Entry | null = null;
const listeners = new Set<() => void>();

function publish(next: Entry | null) {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A page offers its search to the header while mounted (and while `enabled`, e.g. not on a tab without search). */
export function useHeaderSearch(
  value: string,
  onChange: (value: string) => void,
  placeholder: string,
  enabled = true,
) {
  const owner = useRef(Symbol('header-search'));
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  });
  useEffect(() => {
    const me = owner.current;
    if (!enabled) {
      if (current?.owner === me) publish(null);
      return;
    }
    publish({ owner: me, value, placeholder, onChange: v => change.current(v) });
  }, [value, placeholder, enabled]);
  useEffect(() => {
    const me = owner.current;
    // Only clear what this page set: the next page may already have registered its own search.
    return () => {
      if (current?.owner === me) publish(null);
    };
  }, []);
}

/** The header's view of the current page's search (null: the page has none). */
export function useHeaderSearchTarget(): HeaderSearchTarget | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
