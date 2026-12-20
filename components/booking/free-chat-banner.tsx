'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { ChevronRight } from 'lucide-react';

import { PaperLayer } from '@/components/account/paper';
import { ChatIcon } from '@/components/astrologers/app-card-icons';

import { useFreeChatStatus } from '@/hooks/use-free-chat';
import { FREE_CHAT_LIST_PATH } from '@/lib/astrologers/list';

/**
 * The app's FreeChatBanner: "you have a free chat", for clients on home, Astro Connect, My Consultations and Remedies
 * (boss, 2026-12-01), and on Live when nobody is live (2026-12-16). Stays up the whole time the free chat is available (the server decides:
 * showBanner, false while nobody offers one); no close button. Renders nothing for guests and astrologers. Opens Astro
 * Connect filtered to the astrologers who give free chat; onSelect replaces that (on Astro Connect itself).
 */
export function FreeChatBanner({
  className,
  onSelect,
  pinned = false,
}: {
  className?: string;
  onSelect?: () => void;
  /**
   * Phones: stays under the header while the page scrolls (boss, 2026-12-16), on the page's own paper. Desktop
   * scrolls as usual.
   */
  pinned?: boolean;
}) {
  const status = useFreeChatStatus();

  if (status.data?.state !== 'available' || !status.data.showBanner) return null;

  const classes = clsx(
    // Phones: the app's banner (12px gaps, 16 x 12 padding, 14/20 medium).
    'flex w-full items-center gap-3 rounded-[8px] bg-[#720A0B] px-4 py-3 text-left text-white lg:py-2.5 lg:pr-3',
    !pinned && className,
  );
  const content = (
    <>
      <ChatIcon className="h-[22px] w-[22px] shrink-0" />
      <span className="min-w-0 flex-1 font-app text-[14px] font-medium leading-5 lg:text-[15px] lg:font-normal lg:leading-snug">
        You have a free {status.data.minutes}-min chat with an astrologer.{' '}
        {/* The app's wording on phones ("Tap"); desktop keeps the link look. */}
        <span className="lg:hidden">Tap to find one.</span>
        <span className="underline underline-offset-2 max-lg:hidden">Find one</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </>
  );

  const banner = onSelect ? (
    <button type="button" onClick={onSelect} className={classes}>
      {content}
    </button>
  ) : (
    <Link href={FREE_CHAT_LIST_PATH} className={classes}>
      {content}
    </Link>
  );
  if (!pinned) return banner;
  return <PinnedStrip className={className}>{banner}</PinnedStrip>;
}

/**
 * Sticky wrapper under the header (phones). The banner stays on the page's paper while it is stuck, as in the app:
 * the strip around it is a copy of the shell's paper cut to its box (see PinnedTop), so the list slides under the
 * banner without a cream box appearing around it (Rabin, 2026-12-18).
 */
function PinnedStrip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      data-free-chat-strip
      className={clsx(
        'max-lg:sticky max-lg:top-[var(--site-header-h,72px)] max-lg:z-30 max-lg:-mx-4 max-lg:px-4 max-lg:py-2',
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 hidden [clip-path:inset(0)] max-lg:group-data-[account-shell]/shell:block"
      >
        <PaperLayer className="fixed inset-0" />
      </div>
      {children}
    </div>
  );
}
