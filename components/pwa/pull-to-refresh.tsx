'use client';

import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';

import { isStandalone } from '@/lib/pwa/home-screen';

/** Finger travel counts half (feels like a rubber pull); release past this many pixels reloads. */
const TRIGGER = 64;
const MAX = 96;

/** True when the touch started inside a box that scrolls up and down by itself (a chat, a dialog's list...). */
function inInnerScroller(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const { overflowY } = getComputedStyle(el);
    if (/(auto|scroll)/.test(overflowY) && el.scrollHeight > el.clientHeight + 1) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * Pull down at the top of the page to reload: in the Home Screen app (Rabin, 2026-12-16), which has no browser
 * pull-to-refresh, and on the web app's pages in a browser tab, where the browser's bounce and pull-to-refresh are
 * off (globals.css, 2026-12-18). Public pages keep the browser's own. Not inside a box that scrolls by itself, and
 * not while a dialog or drawer is open.
 */
export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<number | null>(null);
  const distance = useRef(0);

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      if (
        (!isStandalone() && !document.querySelector('[data-account-shell]')) ||
        window.scrollY > 0 ||
        e.touches.length !== 1 ||
        document.querySelector('[role="dialog"]') ||
        inInnerScroller(e.target)
      ) {
        start.current = null;
        return;
      }
      start.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current === null) return;
      if (window.scrollY > 0) {
        start.current = null;
        distance.current = 0;
        setPull(0);
        return;
      }
      const next = Math.min(MAX, Math.max(0, (e.touches[0].clientY - start.current) / 2));
      distance.current = next;
      setPull(next);
    };
    const onEnd = () => {
      if (start.current === null) return;
      start.current = null;
      if (distance.current >= TRIGGER) {
        setRefreshing(true);
        window.location.reload();
        return;
      }
      distance.current = 0;
      setPull(0);
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', onEnd);
    document.addEventListener('touchcancel', onEnd);
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  if (!pull && !refreshing) return null;
  const ready = refreshing || pull >= TRIGGER;
  const shown = refreshing ? TRIGGER : pull;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center"
      style={{ top: `calc(var(--site-header-h, 64px) + ${shown - 40}px)` }}
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-full bg-app-secondary shadow-[0_4px_14px_rgba(92,56,23,0.25)]"
        style={{ opacity: Math.min(1, shown / TRIGGER) }}
      >
        <RotateCw
          className={refreshing ? 'h-5 w-5 animate-spin text-app-primary-800' : 'h-5 w-5'}
          style={
            refreshing
              ? undefined
              : {
                  transform: `rotate(${(pull / TRIGGER) * 270}deg)`,
                  color: ready ? '#720A0B' : '#BE7B71',
                }
          }
        />
      </span>
    </div>
  );
}
