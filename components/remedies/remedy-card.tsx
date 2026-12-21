'use client';

import Link from 'next/link';
import clsx from 'clsx';

import { cardImage, moneyLabel, remedyPrice, type Remedy } from '@/lib/remedies/catalogue';

import { CartControls, ShareRemedyButton } from './remedy-bits';
import { useRemedyPaths } from './remedy-paths';

/**
 * The design's product card (Figma "Puja & Rituals1"): picture with the share button on it, "% OFF" ribbon, name,
 * one short line about it, the old and the new price, and the cart button.
 */
export function RemedyCard({
  remedy,
  line = 'subtitle',
}: {
  remedy: Remedy;
  line?: 'subtitle' | 'seller';
}) {
  const paths = useRemedyPaths();
  const price = remedyPrice(remedy);
  const image = cardImage(remedy.media);
  const priceNow = moneyLabel(price.currency, price.value);
  // "NPR 16,000" without the "NPR ": the same number format, no currency.
  const priceOld = price.full !== null ? moneyLabel(price.currency, price.full).replace(/^\S+\s/, '') : null;
  // Products the admin adds have no astrologer: they're Astro Sewa's own (boss, 2026-12-17).
  const seller = `by ${remedy.astrologer?.astrologerName || 'Astro Sewa'}`;
  const about = line === 'seller' ? seller : remedy.subtitle?.trim() || seller;
  return (
    <article className="group relative flex w-full flex-col gap-2 overflow-hidden rounded-[12px] border border-[#BE7B71] bg-[#FFFAE6] p-3 shadow-[2px_2px_4px_rgba(190,123,113,0.3)] transition-shadow hover:shadow-[2px_4px_12px_rgba(190,123,113,0.45)]">
      <div className="relative aspect-[166/100] w-full overflow-hidden rounded-[12px] border-[0.4px] border-[#7F7F7F] bg-[#F1DBD7]">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img
            src={image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-[#FFFAE6] text-[24px] font-bold leading-8 text-app-primary-800">
            {remedy.name.charAt(0).toUpperCase()}
          </span>
        )}
        <ShareRemedyButton
          remedy={remedy}
          price={price}
          iconClassName="h-4 w-4"
          className="absolute left-1.5 top-[5px] z-[2] h-6 w-6 rounded-full bg-[#F8F3DF] text-app-primary-800 shadow-[4px_4px_4px_rgba(0,0,0,0.25)]"
        />
      </div>
      {remedy.discount > 0 ? (
        <span className="pointer-events-none absolute right-[-34px] top-[16px] z-[1] w-[130px] rotate-45 bg-app-primary-800 py-0.5 text-center font-raleway text-[14px] font-medium leading-4 text-[#FFFAE6]">
          {remedy.discount}% OFF
        </span>
      ) : null}

      <div className="@container flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-1">
          <h3 className="truncate text-[14px] font-semibold leading-[19px] text-app-primary-800">
            {/* The whole card opens the product (stretched link); the buttons sit above it. */}
            <Link
              href={paths.product(remedy.id)}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[12px] focus-visible:after:ring-2 focus-visible:after:ring-primary"
            >
              {remedy.name}
            </Link>
          </h3>
          <p
            className={clsx(
              'font-raleway text-[10px] font-medium leading-3 text-[#BE7B71]',
              line === 'seller' ? 'truncate' : 'line-clamp-2 min-h-6',
            )}
          >
            {about}
          </p>
        </div>
        <div aria-hidden className="h-px bg-[#BE7B71]/50" />
        {/* Both prices always share one line (boss, 2026-12-21) and neither is ever cut off: the text is 16px when
            it fits, and shrinks with the card's width and the number of characters when it doesn't (measured: a
            character of the real price is about 0.58 of the font size wide, of the old one 0.52; 10px = the gap). The old price goes without its currency to leave the real one room. */}
        <p
          style={{ '--price-ems': priceNow.length * 0.58 + (priceOld ? priceOld.length * 0.85 * 0.52 : 0) } as React.CSSProperties}
          className="flex items-baseline justify-between gap-x-2 whitespace-nowrap text-[length:min(16px,max(9px,calc((100cqw-10px)/var(--price-ems))))] leading-[22px]"
        >
          {priceOld ? <s className="font-raleway text-[0.85em] text-[#7F7F7F]">{priceOld}</s> : null}
          <span className="ml-auto font-semibold text-app-primary-800">{priceNow}</span>
        </p>
        <div className="relative z-[1] mt-auto">
          <CartControls remedy={remedy} variant="card" />
        </div>
      </div>
    </article>
  );
}

export function RemedyCardSkeleton() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-2 rounded-[12px] border border-[#e3c9b5] bg-[#FFFAE6] p-3"
    >
      <div className="aspect-[166/100] w-full animate-pulse rounded-[12px] bg-[#efe6da]" />
      <div className="h-[19px] w-4/5 animate-pulse rounded bg-[#efe6da]" />
      <div className="h-6 w-full animate-pulse rounded bg-[#efe6da]" />
      <div className="h-[22px] w-2/5 animate-pulse self-end rounded bg-[#efe6da]" />
      <div className="h-[30px] w-full animate-pulse rounded-[8px] bg-[#efe6da]" />
    </div>
  );
}
