'use client';

import Link from 'next/link';

import { coverImage, moneyLabel, remedyPrice, type Remedy } from '@/lib/remedies/catalogue';

import { CartControls, ShareRemedyButton } from './remedy-bits';
import { useRemedyPaths } from './remedy-paths';

/** The app's RemedyCard: image, "% OFF" ribbon, name + share, seller, category, price, cart controls. */
export function RemedyCard({ remedy }: { remedy: Remedy }) {
  const paths = useRemedyPaths();
  const price = remedyPrice(remedy);
  const image = coverImage(remedy.media);
  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-2xl border border-app-primary-400 bg-[#FFFAE6] shadow-[0_2px_4px_rgba(114,10,11,0.08)] transition-shadow hover:shadow-[0_6px_18px_rgba(114,10,11,0.14)]">
      <div className="relative aspect-[1/1.05] w-full overflow-hidden bg-[#F1DBD7]">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img
            src={image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-[#FFFAE6] text-[24px] font-bold leading-8 text-app-primary-800 lg:font-raleway lg:text-[32px]">
            {remedy.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      {remedy.discount > 0 ? (
        // Phones: the app's ribbon (96px wide, 10/14 semibold).
        <span className="absolute right-[-28px] top-[18px] w-[96px] rotate-45 bg-app-primary-800 py-[3px] text-center text-[10px] font-semibold leading-[14px] text-white lg:right-[-30px] lg:top-[16px] lg:w-[110px] lg:text-[11px]">
          {remedy.discount}% OFF
        </span>
      ) : null}

      {/* Phones: the app's text sizes (14/20 name and price, 10/14 seller, category and old price). */}
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <div className="flex items-start justify-between gap-1.5">
          <h3 className="line-clamp-2 h-10 flex-1 text-[14px] font-semibold leading-5 text-app-neutral-800 lg:text-[15px]">
            {/* The whole card opens the product (stretched link); the buttons sit above it. */}
            <Link
              href={paths.product(remedy.id)}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-primary"
            >
              {remedy.name}
            </Link>
          </h3>
          <ShareRemedyButton
            remedy={remedy}
            price={price}
            className="relative z-[1] -m-[3px] h-6 w-6 lg:m-0"
          />
        </div>
        {/* Products the admin adds have no astrologer: they're Astro Sewa's own (boss, 2026-12-17). */}
        <p className="truncate text-[10px] leading-[14px] text-app-primary-800 max-lg:-mt-0.5 lg:text-[12px] lg:leading-normal">
          by {remedy.astrologer?.astrologerName || 'Astro Sewa'}
        </p>
        {remedy.category?.title ? (
          <p className="truncate text-[10px] leading-[14px] text-[#79787A] max-lg:-mt-0.5 lg:text-[12px] lg:leading-normal">
            {remedy.category.title}
          </p>
        ) : null}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 lg:items-baseline">
          <span className="text-[14px] font-semibold leading-5 text-app-primary-800 lg:text-[15px]">
            {moneyLabel(price.currency, price.value)}
          </span>
          {price.full !== null ? (
            <s className="text-[10px] leading-[14px] text-[#949395] lg:text-[12px]">
              {moneyLabel(price.currency, price.full)}
            </s>
          ) : null}
        </p>
        {/* 6px above the button on phones (the app's marginTop), pushed to the card's foot in a taller row. */}
        <div className="relative z-[1] mt-auto pt-0.5 lg:pt-1">
          <CartControls remedy={remedy} variant="card" />
        </div>
      </div>
    </article>
  );
}

export function RemedyCardSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-2xl border border-[#e3c9b5] bg-[#FFFAE6]">
      <div className="aspect-[1/1.05] w-full animate-pulse bg-[#efe6da]" />
      <div className="flex flex-col gap-2 p-2.5">
        <div className="h-4 w-4/5 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-4 w-2/5 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-7 w-full animate-pulse rounded-lg bg-[#efe6da] lg:h-[34px]" />
      </div>
    </div>
  );
}
