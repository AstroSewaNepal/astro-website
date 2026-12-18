'use client';

/**
 * A reloaded page opens at its top (boss, 2026-12-18: pages "started from the middle" after a reload or a pull to
 * refresh). Browsers put a reloaded page back where it was scrolled, and since our lists arrive after the page, it
 * landed at odd places (and under the pinned bars). Only the reload is touched: going back still returns to where
 * you were, which is the browser's same mechanism, so it is switched back on once the page has loaded.
 * Runs when the script loads, before the lists come in, not in an effect.
 */
if (typeof window !== 'undefined') {
  const entry = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  if (entry?.type === 'reload' && 'scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const restore = () =>
      window.setTimeout(() => (window.history.scrollRestoration = 'auto'), 1500);
    if (document.readyState === 'complete') restore();
    else window.addEventListener('load', restore, { once: true });
  }
}

export function ReloadAtTop() {
  return null;
}
