'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { ChevronRight, MessageCircle } from 'lucide-react';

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
   * Phones: stays under the header while the page scrolls (boss, 2026-12-16), on a solid strip so the page slides
   * under it. Desktop scrolls as usual.
   */
  pinned?: boolean;
}) {
  const status = useFreeChatStatus();

  if (status.data?.state !== 'available' || !status.data.showBanner) return null;

  const classes = clsx(
    'flex w-full items-center gap-3 rounded-lg bg-[#720A0B] py-2.5 pl-4 pr-3 text-left text-white',
    !pinned && className,
  );
  const content = (
    <>
      <MessageCircle className="h-[22px] w-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0 flex-1 font-app text-[15px] leading-snug">
        You have a free {status.data.minutes}-min chat with an astrologer.{' '}
        <span className="underline underline-offset-2">Find one</span>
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
  return (
    <div
      className={clsx(
        'max-lg:sticky max-lg:top-[var(--site-header-h,64px)] max-lg:z-30 max-lg:-mx-4 max-lg:bg-app-secondary max-lg:px-4 max-lg:py-2 max-lg:shadow-[0_7px_17px_-10px_rgba(0,0,0,0.18)]',
        className,
      )}
    >
      {banner}
    </div>
  );
}
