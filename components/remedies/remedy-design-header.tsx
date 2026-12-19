'use client';

import Link from 'next/link';
import { ChevronLeft, ClipboardList, Search, ShoppingCart, X } from 'lucide-react';
import clsx from 'clsx';

import { useRemedyCart } from '@/hooks/use-remedy-cart';
import { CART_PATH, ORDERS_PATH } from '@/lib/remedies/catalogue';

// The Remedies design's own page tops (boss's Figma, 2026-12-18). On phones and tablets the shop's inside pages
// (a category, a product, the cart) show no site header: each draws its own top, as in the design.

/** Round cream icon button of the design's top rows (32px, soft shadow). */
const ROUND =
  'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFFAE6] text-app-primary-800 shadow-[4px_4px_8px_rgba(0,0,0,0.25)]';

/** The design's back button: a 24px cream disc with the chevron. */
export function DesignBack({ href, className }: { href: string; className?: string }) {
  return (
    <Link
      href={href}
      aria-label="Back"
      className={clsx(
        // 24px disc in a 40px tap area.
        '-m-2 flex h-10 w-10 shrink-0 items-center justify-center',
        className,
      )}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F8F3DF] text-app-primary-800">
        <ChevronLeft className="h-[18px] w-[18px] -translate-x-px" strokeWidth={2.5} aria-hidden />
      </span>
    </Link>
  );
}

/** Orders (clipboard) and the cart with its count: clients only. `plain` = no disc (on a cream top row). */
export function DesignShopButtons({ plain = false }: { plain?: boolean }) {
  const { isClient, count } = useRemedyCart();
  if (!isClient) return null;
  const button = plain
    ? 'relative flex h-8 w-8 shrink-0 items-center justify-center text-app-primary-800'
    : ROUND;
  return (
    <div className="flex shrink-0 items-center gap-3">
      <Link href={ORDERS_PATH} aria-label="Orders" className={button}>
        <ClipboardList className="h-6 w-6" strokeWidth={2} aria-hidden />
      </Link>
      <Link
        href={CART_PATH}
        aria-label={count ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart'}
        className={button}
      >
        <ShoppingCart className="h-6 w-6" strokeWidth={1.75} aria-hidden />
        {count > 0 ? (
          <span className="absolute right-0 top-0 flex h-[13px] min-w-[13px] items-center justify-center rounded-full bg-app-primary-800 px-[3px] text-[8px] font-bold leading-[11px] text-[#FFFAE6] ring-1 ring-[#FFFAE6]">
            {count > 99 ? '99+' : count}
          </span>
        ) : null}
      </Link>
    </div>
  );
}

/**
 * A category's top (Figma "Puja & Rituals1"): its photo under a maroon fade, with back, the title, Orders and the
 * cart on it, then the description. (The design repeats the title, large, above the description; Rabin, 2026-12-19:
 * one title is enough.) Phones and tablets only.
 *
 * The first 57px (the button row) stay pinned while the page scrolls (boss, 2026-12-18: the title and the cart must
 * not scroll away). The photo is painted twice, on the pinned row and on the rest, lined up so it reads as one.
 */
export function CategoryHero({
  title,
  description,
  photo,
  backHref,
}: {
  title: string;
  description?: string | null;
  photo: string | null;
  backHref: string;
}) {
  const fade =
    'linear-gradient(90deg,#720A0B 0%,rgba(142,87,78,0.72) 54%,rgba(255,255,255,0) 100%)';
  const style = {
    backgroundImage: photo ? `${fade}, url("${photo}")` : fade,
  } as const;
  // Up to 430px wide the photo keeps the design's size (430 x 200, centred); wider, it spans the screen.
  const paint =
    'bg-app-primary-800 bg-no-repeat [background-size:100%_100%,auto_200px] min-[431px]:[background-size:100%_100%,100vw_auto]';
  return (
    <>
      <div
        style={style}
        className={clsx(
          paint,
          // !mb-0: the phone title rule in globals.css puts 12px under any row that holds the h1.
          'sticky top-0 z-30 -mx-4 -mt-2 !mb-0 flex h-[57px] items-center justify-between gap-3 px-5 lg:hidden',
          '[background-position:0_0,center_-21px] min-[431px]:[background-position:0_0,0_-4.9vw]',
        )}
      >
        <DesignBack href={backHref} />
        <h1 className="mb-0 min-w-0 flex-1 truncate text-center text-[24px] font-bold !leading-[33px] text-[#FFFCFC] [text-shadow:4px_4px_4px_rgba(0,0,0,0.25)]">
          {title}
        </h1>
        <DesignShopButtons />
      </div>
      <div
        style={style}
        className={clsx(
          paint,
          '-mx-4 flex flex-col px-5 pb-[15px] pt-1 lg:hidden',
          '[background-position:0_0,center_-78px] min-[431px]:[background-position:0_0,0_calc(-4.9vw-57px)]',
        )}
      >
        {description ? (
          <p className="line-clamp-3 max-w-[62%] font-raleway text-[12px] font-medium leading-[14px] text-[#FFFAE6] [text-shadow:0_4px_4px_rgba(0,0,0,0.25)]">
            {description}
          </p>
        ) : null}
      </div>
      {/* Desktop: the same top as one rounded banner (the page's own header stays above it). */}
      <div
        style={style}
        className="relative flex h-[200px] flex-col justify-between rounded-[16px] bg-app-primary-800 bg-cover bg-center bg-no-repeat px-6 pb-6 pt-5 shadow-[2px_2px_8px_rgba(0,0,0,0.25)] max-lg:hidden"
      >
        <div className="flex items-center justify-between gap-3">
          <DesignBack href={backHref} />
          <DesignShopButtons />
        </div>
        <div className="flex max-w-[52%] flex-col gap-1">
          <p
            aria-hidden
            className="truncate text-[32px] font-bold leading-[44px] text-[#F8F3DF] [text-shadow:0_4px_4px_rgba(0,0,0,0.25)]"
          >
            {title}
          </p>
          {description ? (
            <p className="line-clamp-3 font-raleway text-[14px] font-medium leading-[18px] text-[#FFFAE6] [text-shadow:0_4px_4px_rgba(0,0,0,0.25)]">
              {description}
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** The design's search box: 48px, 2px maroon outline, the magnifier on the left. */
export function DesignSearchBox({
  value,
  onChange,
  label,
  placeholder = 'Search for remedies, puja, yantra....',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label
      className={clsx(
        'flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[40px] border-2 border-app-primary-800 bg-[#FFFAE6] px-3',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <Search className="h-6 w-6 shrink-0 text-[#BE7B71]" strokeWidth={1.5} aria-hidden />
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent font-raleway text-[14px] leading-4 text-[#424242] outline-none placeholder:text-[#7F7F7F] [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="shrink-0 text-app-primary-800"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      ) : null}
    </label>
  );
}
