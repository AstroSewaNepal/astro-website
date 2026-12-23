'use client';

import { canUseShareSheet } from '@/lib/share';
import { BackChevron } from '@/components/account/subpage-back';
import { useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2, Minus, Plus, Share2, ShoppingCart } from 'lucide-react';
import clsx from 'clsx';

import {
  CartIcon,
  QuantityMinusIcon,
  QuantityPlusIcon,
} from '@/components/astrologers/app-card-icons';
import { useRemedyCart, useRemedyCartLine } from '@/hooks/use-remedy-cart';
import {
  CART_PATH,
  ORDERS_PATH,
  moneyLabel,
  remedyPath,
  type Remedy,
} from '@/lib/remedies/catalogue';

/** The app's cart icon with the units badge (clients only). */
export function CartButton() {
  const { isClient, count } = useRemedyCart();
  if (!isClient) return null;
  return (
    <Link
      href={CART_PATH}
      aria-label={count ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart'}
      className="relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-app-primary-400 text-app-primary-800"
    >
      <CartIcon className="h-5 w-5" />
      {count > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-app-primary-800 px-1 text-[11px] leading-none text-white">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
}

/** The app's "Orders" pill (My Payments, remedies only). */
export function OrdersButton() {
  const { isClient } = useRemedyCart();
  if (!isClient) return null;
  return (
    <Link
      href={ORDERS_PATH}
      className="flex h-[38px] shrink-0 items-center rounded-full border-[1.5px] border-app-primary-800 px-4 font-app text-[15px] leading-5 text-app-primary-800"
    >
      Orders
    </Link>
  );
}

/**
 * Page title row, the app's AppPageTitle. The Remedies tab: title on the left, Orders + cart on the right. A
 * category (a sub-page): on phones the title is centred on the screen with the cart at the right edge, and a title
 * too long for the row gets a smaller font (down to 70%, the app's adjustsFontSizeToFit) instead of being cut off.
 * 42px tall (the round button) with the app's 4px under it on phones (important: the phone title rule in globals.css
 * sets 12px); `centered` marks the sub-page.
 */
export function RemediesHeader({
  title,
  orders = false,
  action,
  centered = false,
  filter,
}: {
  title: string;
  orders?: boolean;
  /** Extra button on the right (the astrologer's Manage Remedies). */
  action?: React.ReactNode;
  centered?: boolean;
  /** Sort & filter button (a category's products): beside the title, left edge on phones, by the cart on desktop. */
  filter?: React.ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !centered) return;
    const fit = () => {
      el.style.fontSize = '';
      if (!window.matchMedia('(max-width: 1023.98px)').matches) return;
      // Both include the side padding that keeps the title clear of the cart.
      const style = getComputedStyle(el);
      const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const room = el.clientWidth - pad;
      const need = el.scrollWidth - pad;
      if (room > 0 && need > room)
        el.style.fontSize = `${Math.max(19.6, Math.floor((28 * room * 10) / need) / 10)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    // The font loads after the first measure.
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [title, centered]);
  return (
    <div className="relative flex min-h-[42px] items-center justify-between gap-3 max-lg:mb-1! lg:mb-4">
      {/* 2px down on phones: Android sets this 28/34 line that much lower than a browser does (measured). */}
      <h1
        ref={ref}
        className={clsx(
          'min-w-0 truncate text-[28px] font-normal leading-[34px] text-app-primary-800 max-lg:relative max-lg:top-[2px] lg:text-[34px] lg:leading-normal',
          // Room for the cart on both sides, so the title is centred on the screen, not on what the cart leaves.
          centered && 'max-lg:px-[50px]',
        )}
      >
        <BackChevron className="mr-1 align-middle" />
        {title}
      </h1>
      {filter ? <span className="absolute left-0 top-0 lg:hidden">{filter}</span> : null}
      <div
        className={clsx(
          'flex shrink-0 items-center gap-2',
          centered && 'max-lg:absolute max-lg:right-0 max-lg:top-0',
        )}
      >
        {action}
        {filter ? <span className="max-lg:hidden">{filter}</span> : null}
        {orders ? <OrdersButton /> : null}
        <CartButton />
      </div>
    </div>
  );
}

/** Add to Cart, or − quantity + once it's in the cart (the app's RemedyCartControls). */
export function CartControls({
  remedy,
  variant,
}: {
  remedy: Pick<Remedy, 'id' | 'deliveryType' | 'stock'>;
  variant: 'card' | 'footer';
}) {
  const { canBuy, line, inStock, atLimit, busy, error, addToCart, increase, decrease } =
    useRemedyCartLine(remedy);
  if (!canBuy) return null;
  const footer = variant === 'footer';
  // Inside a card that is itself a link: keep the click on the button.
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div className="flex flex-col gap-1">
      {line ? (
        <div
          className={clsx(
            'flex items-center justify-between',
            footer
              ? 'h-[52px] justify-center gap-8'
              : // The design's row: 1px maroon border, 8 x 4 padding, 20px round maroon buttons.
                'h-[30px] rounded-[8px] border border-app-primary-800 px-2',
          )}
        >
          <button
            type="button"
            onClick={stop(decrease)}
            disabled={busy}
            aria-label={line.quantity > 1 ? 'Remove one' : 'Remove from cart'}
            className={clsx(
              'flex items-center justify-center text-app-primary-800 disabled:opacity-50',
              // Card: a 20px disc in a 30px tap area pulled back out of the layout.
              footer ? 'h-11 w-11' : '-m-[5px] h-[30px] w-[30px]',
            )}
          >
            {footer ? (
              <QuantityMinusIcon className="h-6 w-6" />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-app-primary-800 text-[#FFFAE6]">
                <Minus className="h-4 w-4" strokeWidth={3} aria-hidden />
              </span>
            )}
          </button>
          <span
            aria-live="polite"
            className={clsx(
              'text-center font-semibold text-app-neutral-800',
              footer
                ? 'min-w-8 text-[16px] leading-[22px]'
                : 'min-w-5 text-[16px] font-normal leading-[22px] text-app-primary-800',
            )}
          >
            {busy ? (
              <Loader2
                className="mx-auto h-4 w-4 animate-spin text-app-primary-800"
                aria-label="Updating"
              />
            ) : (
              line.quantity
            )}
          </span>
          <button
            type="button"
            onClick={stop(increase)}
            disabled={busy || atLimit}
            aria-label="Add one more"
            className={clsx(
              'flex items-center justify-center text-app-primary-800 disabled:opacity-50',
              footer ? 'h-11 w-11' : '-m-[5px] h-[30px] w-[30px]',
            )}
          >
            {footer ? (
              <QuantityPlusIcon className="h-6 w-6" />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-app-primary-800 text-[#FFFAE6]">
                <Plus className="h-4 w-4" strokeWidth={3} aria-hidden />
              </span>
            )}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={stop(addToCart)}
          disabled={busy || !inStock}
          className={clsx(
            'flex w-full items-center justify-center gap-2 bg-app-primary-800 text-white disabled:opacity-60',
            footer
              ? 'h-[52px] rounded-full text-[17px] font-semibold'
              : // The design's card button: 30px, cart icon, 16/22 text.
                'h-[30px] rounded-[8px] text-[16px] leading-[22px] text-[#FFFAE6] @max-[130px]:gap-1 @max-[130px]:text-[14px]',
          )}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : !inStock ? null : footer ? (
            <CartIcon className="h-5 w-5" />
          ) : (
            <ShoppingCart className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
          )}
          {inStock ? 'Add to Cart' : 'Out of stock'}
        </button>
      )}
      {error ? (
        <p role="alert" className="text-[12px] leading-4 text-[#b3261e]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Share a product: the phone's share sheet, else copy the link (the app's shareRemedy text). */
export function ShareRemedyButton({
  remedy,
  price,
  className,
  iconClassName = 'h-[18px] w-[18px]',
}: {
  remedy: Pick<Remedy, 'id' | 'name' | 'discount'>;
  price: { currency: string; value: number };
  className?: string;
  iconClassName?: string;
}) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}${remedyPath(remedy.id)}`;
    const off = remedy.discount > 0 ? ` (${remedy.discount}% OFF)` : '';
    const text = `Check out "${remedy.name}" on AstroSewa!\n${moneyLabel(price.currency, price.value)}${off}`;
    if (canUseShareSheet()) {
      try {
        await navigator.share({ title: remedy.name, text, url });
        return;
      } catch (error) {
        if ((error as DOMException)?.name === 'AbortError') return; // closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', url);
    }
  };
  return (
    <button
      type="button"
      onClick={e => {
        e.preventDefault();
        e.stopPropagation();
        void share();
      }}
      aria-label={copied ? 'Link copied' : `Share ${remedy.name}`}
      className={clsx('flex shrink-0 items-center justify-center text-primary', className)}
    >
      <Share2 className={iconClassName} strokeWidth={1.5} aria-hidden />
      {copied ? (
        <span className="absolute left-0 top-full z-10 mt-1 whitespace-nowrap rounded-md bg-[#1C1C1C] px-2 py-1 font-app text-[12px] text-white">
          Link copied
        </span>
      ) : null}
    </button>
  );
}

/** Desktop's "Go to Cart (n)": a button at the end of the search row, there once the cart has something (boss, 2026-12-21). */
export function GoToCartButton() {
  const { isClient, count } = useRemedyCart();
  if (!isClient || count === 0) return null;
  return (
    <Link
      href={CART_PATH}
      className="ml-auto hidden h-11 shrink-0 items-center gap-2 rounded-full bg-app-primary-800 px-6 font-raleway text-[16px] font-medium text-app-secondary transition-opacity hover:opacity-90 lg:flex"
    >
      <CartIcon className="h-[18px] w-[18px]" />
      Go to Cart
      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-app-secondary px-1 font-app text-[11px] leading-[14px] text-app-primary-800">
        {count}
      </span>
    </Link>
  );
}

/**
 * A floating "Go to Cart (n)" bar over a category's products on phones, as the app's (its large button: 58px,
 * Raleway 20/26). Fixed a little above the tabs, so it never scrolls away with the page (boss, 2026-12-18; it was
 * sticky and rode up at the end of the list); the spacer keeps the last products clear of it.
 */
export function GoToCartBar() {
  const { isClient, count } = useRemedyCart();
  if (!isClient || count === 0) return null;
  return (
    <>
      {/* Room for the bar (58px + 8 under it) so the last row of products can scroll clear of it. */}
      <div aria-hidden className="h-[72px] lg:hidden" />
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-30 px-4 pb-2 lg:hidden">
        <Link
          href={CART_PATH}
          className="pointer-events-auto flex h-[58px] w-full items-center justify-center gap-2 rounded-[32px] bg-app-primary-800 font-raleway text-[20px] font-medium leading-[26px] text-app-secondary shadow-[0_6px_18px_rgba(0,0,0,0.18)]"
        >
          <CartIcon className="h-5 w-5" />
          Go to Cart
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-app-secondary px-1 font-app text-[11px] leading-[14px] text-app-primary-800">
            {count}
          </span>
        </Link>
      </div>
    </>
  );
}
