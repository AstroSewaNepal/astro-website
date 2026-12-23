'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Banknote,
  BookOpen,
  Briefcase,
  ChevronLeft,
  CircleCheck,
  CircleX,
  Expand,
  Flower,
  GraduationCap,
  Heart,
  House,
  Loader2,
  Minus,
  Plus,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import clsx from 'clsx';

import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useRemedyCartLine } from '@/hooks/use-remedy-cart';
import {
  deliveryLabel,
  moneyLabel,
  remediesListPath,
  remedyPrice,
  sortedMedia,
  type Remedy,
  type RemedyMedia,
} from '@/lib/remedies/catalogue';

import { categoryTitle } from '@/lib/remedies/design';

import { ShareRemedyButton } from './remedy-bits';
import { RemedyCard } from './remedy-card';
import { RemedyDescription } from './remedy-description';
import { DesignBack, DesignShopButtons } from './remedy-design-header';
import { GalleryLightbox } from './remedy-detail';
import { useRemedyPaths } from './remedy-paths';

const CARD = 'rounded-[12px] border border-[#BE7B71] bg-[#FFFAE6] p-3';

/**
 * A product on phones and tablets, the Remedies design (Figma "Ganesh Puja details"): a cream top row (back, the
 * name, Orders, cart), the pictures edge to edge with share, the ribbon and "full screen" on them, then cards:
 * name and price, what it helps with, the description, delivery and stock, and two more products. Buying is a bar
 * at the foot of the screen, in place of the tabs.
 */
export function PhoneDetail({
  remedy,
  subtitle,
  hasDescription,
}: {
  remedy: Remedy;
  subtitle: string | null;
  hasDescription: boolean;
}) {
  const paths = useRemedyPaths();
  const price = remedyPrice(remedy);
  const inStock = remedy.stock > 0;
  const back = remedy.category?.categoryId
    ? paths.category(remedy.category.categoryId)
    : paths.home;
  return (
    <div className="flex w-full flex-col">
      {/* 12px above and 20px under the row, as the design's top without the phone's status bar. It stays pinned. */}
      <div className="sticky top-0 z-30 -mx-4 -mt-2 flex items-center justify-between gap-3 bg-[#FFFAE6] px-5 pb-5 pt-3 lg:hidden">
        <DesignBack href={back} />
        <p
          aria-hidden
          className="min-w-0 flex-1 truncate text-center text-[24px] font-bold leading-[33px] text-app-primary-800"
        >
          {remedy.name}
        </p>
        <DesignShopButtons plain />
      </div>

      {/* Desktop: back to the category on the left, Orders and the cart on the right. */}
      <div className="mb-4 flex items-center justify-between gap-3 max-lg:hidden">
        <Link
          href={back}
          className="inline-flex min-w-0 items-center gap-2 text-[16px] font-semibold text-app-primary-800 hover:underline"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFFAE6] shadow-[2px_2px_4px_rgba(0,0,0,0.2)]">
            <ChevronLeft
              className="h-[18px] w-[18px] -translate-x-px"
              strokeWidth={2.5}
              aria-hidden
            />
          </span>
          <span className="truncate">{categoryTitle(remedy.category?.title) || 'Remedies'}</span>
        </Link>
        <DesignShopButtons />
      </div>

      {/* Desktop: the pictures on the left (they stay in view), the same cards on the right, more products below. */}
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="lg:sticky lg:top-24">
          <PhoneGallery remedy={remedy} />
        </div>

        <div className="mx-1 mt-3 flex flex-col gap-3 lg:mx-0 lg:mt-0">
          <section className={clsx(CARD, 'flex flex-col gap-4')}>
            <div className="flex flex-col gap-1">
              <h1 className="mb-0 break-words text-[32px] font-bold !leading-[44px] text-app-primary-800">
                {remedy.name}
              </h1>
              {subtitle ? (
                <p className="font-raleway text-[16px] font-medium leading-[19px] text-app-primary-800">
                  {subtitle}
                </p>
              ) : null}
            </div>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[24px] font-bold leading-[33px] text-app-primary-800">
                {moneyLabel(price.currency, price.value)}
              </span>
              {price.full !== null ? (
                <>
                  <span aria-hidden className="h-[33px] w-px bg-[#BE7B71]" />
                  <s className="font-raleway text-[20px] leading-[23px] text-[#7F7F7F]">
                    {moneyLabel(price.currency, price.full)}
                  </s>
                </>
              ) : null}
            </p>
          </section>

          {remedy.subcategory?.length ? (
            <ul className="flex flex-wrap gap-2" aria-label="Helps with">
              {remedy.subcategory.map(tag => {
                const Icon = tagIcon(tag);
                return (
                  <li
                    key={tag}
                    className="flex h-9 items-center gap-2 rounded-[20px] border border-app-primary-800 bg-[#FFFAE6] px-3 font-raleway text-[16px] font-medium leading-[19px] text-app-primary-800"
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                    {tag}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {hasDescription ? (
            <section className={clsx(CARD, 'flex flex-col gap-2.5')}>
              <h2 className="text-[20px] font-bold leading-[22px] tracking-[-0.41px] text-app-primary-800">
                Description
              </h2>
              <RemedyDescription description={remedy.description} design />
            </section>
          ) : null}

          <ul className="grid grid-cols-2 gap-3">
            <Fact icon={Truck} label="Delivery Type" value={deliveryShort(remedy.deliveryType)} />
            <Fact
              icon={inStock ? CircleCheck : CircleX}
              label="Stock"
              value={
                inStock
                  ? `${remedy.stock} ${remedy.stock === 1 ? 'unit' : 'units'}`
                  : 'Out of stock'
              }
            />
          </ul>

          {/* Desktop: buying sits under the facts (phones have the bar at the foot). */}
          <div className="max-lg:hidden">
            <BuyControls remedy={remedy} inStock={inStock} />
          </div>
        </div>
      </div>

      {remedy.category?.categoryId ? (
        <div className="mx-1 mt-3 lg:mx-0 lg:mt-6">
          <YouMayAlsoLike categoryId={remedy.category.categoryId} currentId={remedy.id} />
        </div>
      ) : null}

      <BuyBar remedy={remedy} inStock={inStock} />
    </div>
  );
}

function deliveryShort(type: string): string {
  return deliveryLabel(type).replace(/ Delivery$/, '');
}

/** The design gives each "helps with" chip an icon (Spirituality a flower, Health a heart, Money a banknote). */
function tagIcon(tag: string): typeof Heart {
  const t = tag.toLowerCase();
  if (/spirit/.test(t)) return Flower;
  if (/health|love|relation/.test(t)) return Heart;
  if (/money|financ|wealth/.test(t)) return Banknote;
  if (/career|business|job/.test(t)) return Briefcase;
  if (/educat|stud/.test(t)) return GraduationCap;
  if (/marriage|family|child/.test(t)) return Users;
  if (/property|home|vastu/.test(t)) return House;
  if (/legal|court/.test(t)) return BookOpen;
  return Sparkles;
}

function Fact({ icon: Icon, label, value }: { icon: typeof Truck; label: string; value: string }) {
  return (
    <li className="flex min-w-0 items-start gap-2 rounded-[8px] border border-[#BE7B71] bg-[#FFFAE6] px-3 py-2">
      <Icon className="h-5 w-5 shrink-0 text-app-primary-800" strokeWidth={2} aria-hidden />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-raleway text-[16px] font-semibold leading-[19px] text-app-primary-800">
          {label}
        </span>
        <span className="truncate font-raleway text-[14px] leading-4 text-[#333333]">{value}</span>
      </span>
    </li>
  );
}

/** Swipe between the pictures; dots under them; the round button opens them full screen. */
function PhoneGallery({ remedy }: { remedy: Remedy }) {
  const media: RemedyMedia[] = sortedMedia(remedy.media);
  const price = remedyPrice(remedy);
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const onScroll = () => setActive(Math.round(node.scrollLeft / Math.max(node.clientWidth, 1)));
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => node.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <>
      <div className="relative -mx-4 overflow-hidden lg:mx-0 lg:rounded-[12px] lg:border lg:border-[#BE7B71] lg:shadow-[2px_2px_8px_rgba(0,0,0,0.25)]">
        {/* The design's picture: 430 x 340. */}
        <div
          ref={track}
          className="flex aspect-[430/340] max-h-[60vh] w-full snap-x lg:max-h-[68vh] snap-mandatory overflow-x-auto bg-[#F1DBD7] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {media.length ? (
            media.map((m, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
              <img
                key={m.mediaId}
                src={m.url}
                alt={i === 0 ? remedy.name : ''}
                loading={i === 0 ? 'eager' : 'lazy'}
                className="h-full w-full shrink-0 snap-center object-cover"
              />
            ))
          ) : (
            <span className="flex h-full w-full items-center justify-center font-raleway text-[14px] text-[#7F7F7F]">
              No image available
            </span>
          )}
        </div>
        <ShareRemedyButton
          remedy={remedy}
          price={price}
          iconClassName="h-6 w-6"
          className="absolute left-5 top-[13px] h-8 w-8 rounded-full bg-[#F8F3DF] text-app-primary-800"
        />
        {remedy.discount > 0 ? (
          <span className="pointer-events-none absolute right-[-48px] top-[26px] w-[190px] rotate-45 border border-[#FFFAE6] bg-app-primary-800 py-0.5 text-center font-raleway text-[20px] font-medium leading-[23px] text-[#FFFAE6] shadow-[4px_4px_4px_rgba(114,10,11,0.3)]">
            {remedy.discount}% OFF
          </span>
        ) : null}
        {media.length ? (
          <button
            type="button"
            onClick={() => setZoom(active)}
            aria-label="View the picture full screen"
            className="absolute bottom-3 right-5 flex h-8 w-8 items-center justify-center rounded-full bg-[#F8F3DF] text-app-primary-800"
          >
            <Expand className="h-6 w-6" strokeWidth={2} aria-hidden />
          </button>
        ) : null}
      </div>
      {media.length > 1 ? (
        <div className="mt-3 flex items-center justify-center gap-2" aria-hidden>
          {media.map((m, i) => (
            <span
              key={m.mediaId}
              className={clsx(
                'h-2 w-2 rounded-full',
                i === active ? 'bg-app-primary-800' : 'bg-[#BE7B71]',
              )}
            />
          ))}
        </div>
      ) : null}
      <GalleryLightbox media={media} name={remedy.name} zoom={zoom} setZoom={setZoom} />
    </>
  );
}

/** Two more products of the same category, with the seller's name, and a link to all of them. */
function YouMayAlsoLike({ categoryId, currentId }: { categoryId: string; currentId: string }) {
  const backend = useBackendClient();
  const paths = useRemedyPaths();
  const { countryCode, isResolved } = useBuyerCountry();
  const list = useQuery({
    queryKey: ['remedies', 'list', categoryId, countryCode, 'first-page'],
    queryFn: async () => {
      const res = await backend.request<Remedy[]>(
        'GET',
        remediesListPath(1, categoryId, countryCode),
      );
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: isResolved,
    staleTime: 5 * 60 * 1000,
  });
  const others = (list.data ?? [])
    .filter(r => r.id !== currentId && r.isActive !== false)
    .slice(0, 4);
  if (!others.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-bold leading-[22px] tracking-[-0.41px] text-app-primary-800">
          You May Also Like
        </h2>
        <Link
          href={paths.category(categoryId)}
          className="shrink-0 text-[12px] leading-[22px] tracking-[-0.41px] text-app-primary-800 underline"
        >
          View All
        </Link>
      </div>
      {/* Two on phones (the design), four in a row on desktop. */}
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
        {others.map((r, i) => (
          <li key={r.id} className={clsx('flex min-w-0', i > 1 && 'max-lg:hidden')}>
            <RemedyCard remedy={r} line="seller" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The design's foot: a cream bar with "Add to Cart", or − quantity + once it is in the cart. It takes the place of
 * the tabs on this page (`data-no-tabs`, read by the account shell's tab bar). Buyers only.
 */
function BuyBar({ remedy, inStock }: { remedy: Remedy; inStock: boolean }) {
  const { canBuy } = useRemedyCartLine(remedy);
  if (!canBuy) return null;
  return (
    <>
      {/* The page ends above the bar (91px; the shell already leaves the tabs' 64px). */}
      <div aria-hidden className="h-10 lg:hidden" />
      <div
        data-no-tabs
        className="fixed inset-x-0 bottom-0 z-40 bg-[#FFFAE6] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] lg:hidden"
      >
        <BuyControls remedy={remedy} inStock={inStock} />
      </div>
    </>
  );
}

/** "Add to Cart", or − quantity + once it is in the cart: in the phone's bar and in the desktop column. */
function BuyControls({ remedy, inStock }: { remedy: Remedy; inStock: boolean }) {
  const { canBuy, line, atLimit, busy, error, addToCart, increase, decrease } =
    useRemedyCartLine(remedy);
  if (!canBuy) return null;
  const disc =
    'flex h-11 w-11 items-center justify-center text-[#FFFAE6] disabled:opacity-50 [&>span]:flex [&>span]:h-6 [&>span]:w-6 [&>span]:items-center [&>span]:justify-center [&>span]:rounded-full [&>span]:bg-app-primary-800';
  return (
    <>
      {line ? (
        <div className="flex h-[52px] items-center justify-between rounded-[8px] border border-app-primary-800 px-2.5">
          <button
            type="button"
            onClick={decrease}
            disabled={busy}
            aria-label={line.quantity > 1 ? 'Remove one' : 'Remove from cart'}
            className={disc}
          >
            <span>
              <Minus className="h-4 w-4" strokeWidth={3} aria-hidden />
            </span>
          </button>
          <span aria-live="polite" className="text-[20px] leading-[27px] text-app-primary-800">
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-label="Updating" />
            ) : (
              line.quantity
            )}
          </span>
          <button
            type="button"
            onClick={increase}
            disabled={busy || atLimit}
            aria-label="Add one more"
            className={disc}
          >
            <span>
              <Plus className="h-4 w-4" strokeWidth={3} aria-hidden />
            </span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={addToCart}
          disabled={busy || !inStock}
          className="flex h-[51px] w-full items-center justify-center gap-2 rounded-[8px] bg-app-primary-800 text-[20px] font-medium leading-[27px] text-[#FFFAE6] disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          ) : inStock ? (
            <ShoppingCart className="h-5 w-5" strokeWidth={2} aria-hidden />
          ) : null}
          {inStock ? 'Add to Cart' : 'Out of stock'}
        </button>
      )}
      {error ? (
        <p role="alert" className="mt-1.5 text-center text-[13px] leading-4 text-app-primary-800">
          {error}
        </p>
      ) : null}
    </>
  );
}
