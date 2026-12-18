'use client';

import { useCallback, useEffect } from 'react';

const HISTORY_FLAG = 'sheetOpen';

function entryOnTop(): boolean {
  try {
    return !!(window.history.state as Record<string, unknown> | null)?.[HISTORY_FLAG];
  } catch {
    return false;
  }
}

/**
 * A sheet that the phone's back button (or swipe) closes, like the app's sheets, instead of leaving the page.
 * `open()` adds a history entry before showing the sheet (on the tap, not in an effect, so React's dev
 * double-effects can't push it twice); `close()` takes it away again. Same idea as the chat's image viewer.
 */
export function useBackCloses(isOpen: boolean, setOpen: (open: boolean) => void) {
  useEffect(() => {
    if (!isOpen) return;
    const onPop = () => setOpen(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isOpen, setOpen]);

  const open = useCallback(() => {
    try {
      // Keep the router's own state on the new entry (Next reads it on back).
      window.history.pushState({ ...(window.history.state ?? {}), [HISTORY_FLAG]: true }, '');
    } catch {
      // No history (sandboxed frame): the sheet still opens; back just leaves the page.
    }
    setOpen(true);
  }, [setOpen]);

  const close = useCallback(() => {
    if (entryOnTop()) window.history.back();
    else setOpen(false);
  }, [setOpen]);

  return { open, close };
}
