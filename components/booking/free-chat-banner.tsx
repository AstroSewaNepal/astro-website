'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { MessageCircle, X } from 'lucide-react';

import { useBackendClient } from '@/hooks/use-backend-client';
import { useFreeChatStatus } from '@/hooks/use-free-chat';
import {
  FREE_CHAT_BANNER_SEEN_PATH,
  FREE_CHAT_STATUS_KEY,
  type FreeChatStatus,
} from '@/lib/booking/free-chat';

/**
 * Client home, the app's FreeChatBanner: "you have a free chat", once per free chat (the server decides: showBanner).
 * The link opens Astro Connect, where eligible astrologers show "Free chat"; X just closes it. Either way the server
 * remembers, so it stays gone in other browsers and in the app.
 */
export function FreeChatBanner() {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const status = useFreeChatStatus();

  if (status.data?.state !== 'available' || !status.data.showBanner) return null;

  const dismiss = () => {
    queryClient.setQueryData<FreeChatStatus>(FREE_CHAT_STATUS_KEY, old =>
      old ? { ...old, showBanner: false } : old,
    );
    backend.post(FREE_CHAT_BANNER_SEEN_PATH).catch(() => {
      // Shows again on the next visit; harmless.
    });
  };

  return (
    <div className="flex items-center gap-3 rounded-lg bg-[#720A0B] py-2.5 pl-4 pr-2 text-white">
      <MessageCircle className="h-[22px] w-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
      <Link
        href="/astrologers"
        onClick={dismiss}
        className="min-w-0 flex-1 font-app text-[15px] leading-snug"
      >
        You have a free {status.data.minutes}-min chat with an astrologer.{' '}
        <span className="underline underline-offset-2">Find one</span>
      </Link>
      <button
        type="button"
        aria-label="Close"
        onClick={dismiss}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
