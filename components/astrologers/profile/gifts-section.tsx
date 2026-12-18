'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { GiftImage, GiftSendSheet } from '@/components/astrologers/gift-send-sheet';
import { sectionTitle } from '@/components/astrologers/profile/styles';
import { ChipRow } from '@/components/shared/chip-row';
import { useBackendClient } from '@/hooks/use-backend-client';
import { availableGifts, type Gift, giftPriceLabel } from '@/lib/astrologers/gifts';

/**
 * The app's GiftsSection: one sliding row of gifts priced for the buyer's country; tap one to send it. The shared
 * ChipRow hides the browser scrollbar and gives desktop the side arrows (a mouse has no other way to slide the row).
 * The cream tile behind each gift is the web's own look and stays (Rabin + boss, 2026-12-18: they prefer it to the
 * app's bare discs; the app is to copy these tiles later), so don't restyle the tiles to match the app.
 */
export function GiftsSection({
  astrologerId,
  astrologerName,
  countryCode,
}: {
  astrologerId: string;
  astrologerName: string;
  countryCode: string | null;
}) {
  const backend = useBackendClient();
  const [selected, setSelected] = useState<Gift | null>(null);
  const gifts = useQuery({
    queryKey: ['gifts', countryCode],
    queryFn: () => backend.get<Gift[]>(`/gifts${countryCode ? `?countryCode=${countryCode}` : ''}`),
    staleTime: 10 * 60 * 1000,
  });
  const list = availableGifts(Array.isArray(gifts.data) ? gifts.data : []);
  // Like the app: no section at all when there is nothing to send.
  if (!list.length) return null;

  return (
    <section>
      <h2 className={`${sectionTitle} mb-3`}>Send a Gift</h2>
      <ChipRow className="" rowClassName="gap-3 pb-1">
        {list.map(gift => (
          <div key={gift._id} className="shrink-0">
            <button
              type="button"
              onClick={() => setSelected(gift)}
              className="flex w-[104px] flex-col items-center gap-1.5 rounded-[20px] border border-app-primary-100 bg-app-secondary px-2 pb-3 pt-3 text-center transition-colors hover:bg-app-primary-100/40"
            >
              <GiftImage gift={gift} size={72} />
              <span className="line-clamp-1 w-full text-[14px] font-semibold text-[#4a1a1a]">
                {gift.title}
              </span>
              <span className="text-[13px] text-primary">{giftPriceLabel(gift)}</span>
            </button>
          </div>
        ))}
      </ChipRow>
      <GiftSendSheet
        gift={selected}
        astrologerId={astrologerId}
        astrologerName={astrologerName}
        countryCode={countryCode}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}
