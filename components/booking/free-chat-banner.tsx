'use client';

import Link from 'next/link';
import { ChevronRight, MessageCircle } from 'lucide-react';

import { useFreeChatStatus } from '@/hooks/use-free-chat';
import { FREE_CHAT_LIST_PATH } from '@/lib/astrologers/list';

/**
 * Client home, the app's FreeChatBanner: "you have a free chat". Stays up the whole time the free chat is available
 * (the server decides: showBanner, false while nobody offers one); no close button. Opens Astro Connect filtered to
 * the astrologers who give free chat.
 */
export function FreeChatBanner() {
  const status = useFreeChatStatus();

  if (status.data?.state !== 'available' || !status.data.showBanner) return null;

  return (
    <Link
      href={FREE_CHAT_LIST_PATH}
      className="flex items-center gap-3 rounded-lg bg-[#720A0B] py-2.5 pl-4 pr-3 text-white"
    >
      <MessageCircle className="h-[22px] w-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0 flex-1 font-app text-[15px] leading-snug">
        You have a free {status.data.minutes}-min chat with an astrologer.{' '}
        <span className="underline underline-offset-2">Find one</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </Link>
  );
}
