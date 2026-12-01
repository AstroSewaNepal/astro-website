'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { openOnTopTarget, THEN_PARAM } from '@/lib/push/open';

/** If the page doesn't come in time (offline), home shows itself instead of a blank screen. */
const MAX_COVER_MS = 8000;

/**
 * A base page (account home, or a client's My Consultations) opened by a push tap with ?then=<page>
 * (/notification-open adds it): opens that page on top of the base, so the window's history is base -> page and Back
 * goes to the base instead of closing a new window (and dropping a call, which goes small like after any Back). The
 * base stays covered meanwhile, so it reads as one page load.
 */
export function OpenOnTop({ bases }: { bases: string[] }) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const params = useSearchParams();
  const onBase = bases.includes(pathname);
  const target = onBase ? openOnTopTarget(params.get(THEN_PARAM)) : null;
  const [cover, setCover] = useState(target !== null);
  const started = useRef(false);

  // The page has arrived: uncover (the base stays uncovered when Back returns to it).
  if (cover && !onBase) setCover(false);

  useEffect(() => {
    if (!target || started.current) return;
    started.current = true;
    // The base's own entry drops ?then first, so Back to it doesn't open the page again.
    window.history.replaceState(window.history.state, '', pathname);
    router.push(target);
    const timer = window.setTimeout(() => setCover(false), MAX_COVER_MS);
    return () => window.clearTimeout(timer);
  }, [target, pathname, router]);

  if (!cover) return null;
  return <div aria-hidden className="fixed inset-0 z-[70] bg-[#fbf7ee]" />;
}
