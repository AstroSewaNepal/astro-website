'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Package,
  PackageX,
  ShieldCheck,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import clsx from 'clsx';

import {
  CartIcon,
  QuantityMinusIcon,
  QuantityPlusIcon,
} from '@/components/astrologers/app-card-icons';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useRemedyCartLine } from '@/hooks/use-remedy-cart';
import { BackendError } from '@/lib/backend/client';
import {
  CART_PATH,
  deliveryLabel,
  moneyLabel,
  remediesListPath,
  remedyDetailPath,
  remedyPrice,
  sortedMedia,
  type Remedy,
  type RemedyMedia,
  type RemedyPrice,
} from '@/lib/remedies/catalogue';
import { descriptionHtml } from '@/lib/remedies/description';

import { CartButton, ShareRemedyButton } from './remedy-bits';
import { RemedyCard } from './remedy-card';
import { RemedyDescription } from './remedy-description';
import { useRemedyPaths } from './remedy-paths';

/**
 * A product page (boss, 2026-12-18: rebuilt, the old one was "the worst page"; the app follows once approved).
 * Phones: pictures, then a card with the name, seller, price and three facts, the details as cards, more from the
 * category, and a bar above the tabs with the price and Add to Cart. Desktop: pictures on the left, a buy box on the
 * right (Add to Cart, Buy now), the details and more from the category underneath.
 */
export function RemedyDetail({ remedyId }: { remedyId: string }) {
  const backend = useBackendClient();
  const { countryCode, isResolved } = useBuyerCountry();
  const paths = useRemedyPaths();
  const remedy = useQuery({
    queryKey: ['remedies', 'detail', remedyId, countryCode],
    queryFn: () => backend.get<Remedy>(remedyDetailPath(remedyId, countryCode)),
    enabled: isResolved,
    retry: (count, error) => !(error instanceof BackendError && error.status < 500) && count < 2,
  });

  if (!isResolved || remedy.isPending) return <DetailSkeleton />;
  // The backend also returns switched-off products; they can't be bought, so treat them as gone.
  if (remedy.isError || !remedy.data || remedy.data.isActive === false) {
    const missing = remedy.isError
      ? remedy.error instanceof BackendError && remedy.error.status < 500
      : true;
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <PackageX className="h-14 w-14 text-primary/60" aria-hidden />
        <p className="text-[17px] text-[#4a1a1a]">
          {missing ? 'This remedy is no longer available.' : 'We could not load this remedy.'}
        </p>
        {missing ? (
          <Link
            href={paths.home}
            className="rounded-full bg-primary px-6 py-2.5 text-[16px] text-white"
          >
            Browse Remedies
          </Link>
        ) : (
          <button type="button" onClick={() => remedy.refetch()} className="text-primary underline">
            Try again
          </button>
        )}
      </div>
    );
  }
  return <Detail remedy={remedy.data} />;
}

function Detail({ remedy }: { remedy: Remedy }) {
  const paths = useRemedyPaths();
  const price = remedyPrice(remedy);
  const inStock = remedy.stock > 0;
  const seller = remedy.astrologer?.astrologerName || 'Astro Sewa';
  const descriptionText = useMemo(
    () => plainText(descriptionHtml(remedy.description)),
    [remedy.description],
  );
  // The subtitle is often the description again ("new test" twice): show it only when it says something else.
  const subtitle =
    remedy.subtitle && remedy.subtitle.trim().toLowerCase() !== descriptionText.trim().toLowerCase()
      ? remedy.subtitle.trim()
      : null;

  return (
    <div className="flex w-full flex-col">
      {/* Desktop only (no back in its top bar): "‹ Category" and the cart. Phones: the header's back arrow. */}
      <div className="mb-4 flex items-center justify-between gap-3 max-lg:hidden">
        {remedy.category?.categoryId ? (
          <Link
            href={paths.category(remedy.category.categoryId)}
            className="inline-flex min-w-0 items-center gap-1 text-[15px] text-primary hover:underline"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{remedy.category.title}</span>
          </Link>
        ) : (
          <span />
        )}
        <CartButton />
      </div>

      {/* Desktop: the pictures with the details under them on the left, the buy box on the right, staying in view
          while the left side scrolls (no gaps between uneven cards). Phones, in page order: the pictures, a card
          that slides up over their lower edge, then the details. */}
      <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-10">
        <div className="lg:col-start-1 lg:row-start-1">
          <Gallery media={sortedMedia(remedy.media)} name={remedy.name} />
        </div>

        <section
          aria-label="Product details"
          className="relative z-[1] -mx-4 -mt-5 flex min-w-0 flex-col lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start rounded-t-[24px] bg-[#FFFAE6] px-4 pb-5 pt-4 shadow-[0_-6px_16px_rgba(114,10,11,0.06)] lg:mx-0 lg:mt-0 lg:rounded-[28px] lg:border lg:border-[#E8D5C4] lg:p-7 lg:shadow-[0_12px_32px_rgba(114,10,11,0.08)]"
        >
          <div className="flex items-center justify-between gap-3">
            {remedy.category?.title ? (
              <span className="w-fit truncate rounded-full bg-[#F1DBD7] px-3 py-1 text-[13px] font-medium text-primary">
                {remedy.category.title}
              </span>
            ) : (
              <span />
            )}
            <div className="flex shrink-0 items-center gap-2">
              <ShareRemedyButton
                remedy={remedy}
                price={price}
                className="h-[40px] w-[40px] rounded-full border border-[#BE7B71] bg-[#FFFAE6] transition-colors hover:bg-[#F1DBD7]"
              />
              <div className="empty:hidden lg:hidden">
                <CartButton />
              </div>
            </div>
          </div>

          <h1 className="mt-3 font-raleway text-[24px] font-bold leading-[30px] text-[#1C1C1C] lg:text-[32px] lg:leading-[40px]">
            {remedy.name}
          </h1>
          <p className="mt-1 text-[14px] text-app-primary-800 lg:text-[15px]">by {seller}</p>
          {subtitle ? (
            <p className="mt-2 text-[15px] leading-[22px] text-[#79787A] lg:text-[16px]">
              {subtitle}
            </p>
          ) : null}

          <PriceBlock price={price} discount={remedy.discount} />

          <ul className="mt-4 grid grid-cols-3 gap-2 lg:gap-3">
            <InfoTile
              icon={Package}
              label="Stock"
              tone={inStock ? 'good' : 'bad'}
              value={inStock ? `${remedy.stock} in stock` : 'Out of stock'}
            />
            <InfoTile icon={Truck} label="Delivery" value={deliveryShort(remedy.deliveryType)} />
            <InfoTile icon={UserRound} label="Sold by" value={seller} />
          </ul>

          {/* Desktop: buying sits in the box. */}
          <div className="mt-6 hidden lg:block">
            <BuyActions remedy={remedy} inStock={inStock} />
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-[#79787A]">
              <ShieldCheck className="h-4 w-4 text-[#15B763]" aria-hidden />
              Secure payment with eSewa, Fonepay or card
            </p>
          </div>
        </section>

        {/* The details, as their own cards, one under the other. */}
        <div className="mt-3 flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-2 lg:mt-6 lg:gap-5">
          {descriptionText ? (
            <InfoCard title="About this remedy">
              <RemedyDescription description={remedy.description} />
            </InfoCard>
          ) : null}
          {remedy.subcategory?.length ? (
            <InfoCard title="Helps with">
              <div className="flex flex-wrap gap-1.5">
                {remedy.subcategory.map(tag => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#E8D5C4] bg-white/60 px-3 py-1 text-[13px] text-[#4a4a4a]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </InfoCard>
          ) : null}
          <InfoCard title="Delivery & payment">
            <DeliveryInfo deliveryType={remedy.deliveryType} />
          </InfoCard>
        </div>
      </div>

      {remedy.category?.categoryId ? (
        <MoreFromCategory
          categoryId={remedy.category.categoryId}
          title={remedy.category.title}
          currentId={remedy.id}
        />
      ) : null}

      {/* Phones: the price and buying, fixed a little above the tabs (as the app's footer). */}
      <PhoneBuyBar remedy={remedy} inStock={inStock} />
    </div>
  );
}

/** The text of the description, for comparing it with the subtitle and knowing whether there is one. */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function deliveryShort(type: string): string {
  return deliveryLabel(type).replace(/ Delivery$/, '');
}

function PriceBlock({ price, discount }: { price: RemedyPrice; discount: number }) {
  return (
    <div className="mt-4 rounded-2xl bg-[#F1DBD7]/45 px-4 py-3 lg:px-5 lg:py-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="text-[28px] font-bold leading-none text-primary lg:text-[34px]">
          {moneyLabel(price.currency, price.value)}
        </span>
        {price.full !== null ? (
          <s className="text-[16px] text-[#949395]">{moneyLabel(price.currency, price.full)}</s>
        ) : null}
        {discount > 0 ? (
          <span className="rounded-md bg-primary px-2 py-0.5 text-[13px] font-bold text-white">
            {discount}% OFF
          </span>
        ) : null}
      </div>
      {price.full !== null ? (
        <p className="mt-1.5 text-[14px] font-medium text-[#15B763]">
          You save {moneyLabel(price.currency, price.full - price.value)}
        </p>
      ) : null}
    </div>
  );
}

/** Icon, small label and value; three side by side. */
function InfoTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Package;
  label: string;
  value: string;
  tone?: 'good' | 'bad';
}) {
  const color =
    tone === 'good' ? 'text-[#15B763]' : tone === 'bad' ? 'text-[#FF3B3B]' : 'text-primary';
  return (
    <li className="flex min-w-0 flex-col items-start gap-1.5 rounded-2xl border border-[#EADFD0] bg-white/60 p-2.5 lg:gap-2 lg:p-3">
      <span
        className={clsx(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1DBD7]/70 lg:h-9 lg:w-9',
          color,
        )}
      >
        <Icon className="h-[18px] w-[18px] lg:h-5 lg:w-5" aria-hidden />
      </span>
      <span className="flex w-full min-w-0 flex-col">
        <span className="text-[10px] font-medium uppercase tracking-wide text-[#949395] lg:text-[11px]">
          {label}
        </span>
        <span
          className={clsx(
            'line-clamp-2 break-words text-[13px] font-semibold leading-[18px] lg:text-[14px] lg:leading-5',
            tone ? color : 'text-[#1C1C1C]',
          )}
        >
          {value}
        </span>
      </span>
    </li>
  );
}

function InfoCard({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={clsx(
        'rounded-2xl border border-[#E8D5C4] bg-[#FFFAE6] p-4 lg:rounded-[22px] lg:p-6',
        className,
      )}
    >
      <h2 className="mb-2.5 font-raleway text-[17px] font-semibold text-[#1C1C1C] lg:text-[19px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

type DeliveryCharges = { insideValley: number; outsideValley: number; outOfCountry: number };

/** What the delivery type means for the buyer, the zone charges for physical items, and how paying works. */
function DeliveryInfo({ deliveryType }: { deliveryType: string }) {
  const backend = useBackendClient();
  const physical = deliveryType === 'physical';
  const charges = useQuery({
    queryKey: ['remedies', 'delivery-charges'],
    queryFn: () => backend.get<DeliveryCharges[]>('/delivery-charges'),
    enabled: physical,
    staleTime: 60 * 60 * 1000,
  });
  const zone = Array.isArray(charges.data) ? charges.data[0] : undefined;
  const charge = (n: number) => (n > 0 ? `NPR ${n.toLocaleString('en-IN')}` : 'Free');
  const row =
    'flex items-start gap-2.5 text-[14px] leading-5 text-[#4a4a4a] lg:text-[15px] lg:leading-[22px]';
  return (
    <ul className="flex flex-col gap-3">
      <li className={row}>
        <Truck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
        <span>
          {physical
            ? 'Sent to your address. You choose the delivery area in the cart.'
            : deliveryType === 'onsite'
              ? 'Performed at your place. You give the address, date and time in the cart.'
              : 'Delivered online. Updates come to your email once the order is placed.'}
        </span>
      </li>
      {physical && zone ? (
        <li className="ml-[28px] grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['Inside Valley', zone.insideValley],
              ['Outside Valley', zone.outsideValley],
              ['Out of Country', zone.outOfCountry],
            ] as const
          ).map(([label, value]) => (
            <span
              key={label}
              className="flex flex-col rounded-xl border border-[#EADFD0] bg-white/60 px-1.5 py-2"
            >
              <span className="text-[11px] leading-4 text-[#79787A]">{label}</span>
              <span className="text-[13px] font-semibold text-[#1C1C1C]">{charge(value)}</span>
            </span>
          ))}
        </li>
      ) : null}
      <li className={row}>
        <ShieldCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#15B763]" aria-hidden />
        <span>Secure payment with eSewa, Fonepay or card.</span>
      </li>
    </ul>
  );
}

/** Up to eight other products of the category, in a row that scrolls sideways (a grid on desktop). */
function MoreFromCategory({
  categoryId,
  title,
  currentId,
}: {
  categoryId: string;
  title: string;
  currentId: string;
}) {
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
    .slice(0, 8);
  if (!others.length) return null;
  return (
    <section className="mt-6 lg:mt-10">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate font-raleway text-[18px] font-semibold text-app-primary-800 lg:text-[22px]">
          More from {title}
        </h2>
        <Link
          href={paths.category(categoryId)}
          className="shrink-0 text-[14px] font-medium text-app-primary-800 hover:underline"
        >
          View All
        </Link>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {others.map(r => (
          <li key={r.id} className="w-[160px] shrink-0 snap-start lg:w-auto">
            <RemedyCard remedy={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Buying, the same on phones (the bar above the tabs) and desktop (the buy box): Add to Cart and Buy now (adds it,
 * then opens the cart); once in the cart, the quantity and Go to Cart.
 */
function BuyActions({ remedy, inStock }: { remedy: Remedy; inStock: boolean }) {
  const router = useRouter();
  const { canBuy, line, busy, error, addToCart } = useRemedyCartLine(remedy);
  // Buy now: add, then open the cart once the line is in.
  const [buyNow, setBuyNow] = useState(false);
  // A failed add ends it (the error shows instead).
  const buying = buyNow && !error;
  useEffect(() => {
    if (buying && line) router.push(CART_PATH);
  }, [buying, line, router]);
  if (!canBuy) return null;
  // Each button takes an equal share of its row (flex-1 on the row's children, never on a column).
  const solid =
    'flex h-[50px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-app-primary-800 px-3 text-[16px] font-semibold text-white disabled:opacity-60 lg:h-[52px] lg:text-[17px]';
  const outline =
    'flex h-[50px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-app-primary-800 px-3 text-[16px] font-semibold text-app-primary-800 disabled:opacity-60 lg:h-[52px] lg:text-[17px]';

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        {!inStock ? (
          <button type="button" disabled className={clsx(solid, '!bg-[#BE7B71] !opacity-100')}>
            Out of stock
          </button>
        ) : line ? (
          <>
            <QuantityStepper remedy={remedy} />
            <Link href={CART_PATH} className={solid}>
              <CartIcon className="h-5 w-5 shrink-0" />
              Go to Cart
            </Link>
          </>
        ) : (
          <>
            <button type="button" onClick={addToCart} disabled={busy} className={outline}>
              {busy && !buying ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
              ) : (
                <CartIcon className="h-5 w-5 shrink-0" />
              )}
              Add to Cart
            </button>
            <button
              type="button"
              onClick={() => {
                setBuyNow(true);
                addToCart();
              }}
              disabled={busy}
              className={solid}
            >
              {buying ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : null}
              Buy now
            </button>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-[12px] leading-4 text-[#b3261e]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** − n + in a pill, for a product already in the cart (as wide as the button beside it). */
function QuantityStepper({ remedy }: { remedy: Remedy }) {
  const { line, busy, increase, decrease } = useRemedyCartLine(remedy);
  if (!line) return null;
  const button =
    'flex h-10 w-10 items-center justify-center text-app-primary-800 disabled:opacity-50';
  return (
    <div className="flex h-[50px] min-w-0 flex-1 items-center justify-between gap-1 rounded-full border-[1.5px] border-app-primary-400 bg-[#FFFAE6] px-1.5 lg:h-[52px]">
      <button
        type="button"
        onClick={decrease}
        disabled={busy}
        aria-label={line.quantity > 1 ? 'Remove one' : 'Remove from cart'}
        className={button}
      >
        <QuantityMinusIcon className="h-6 w-6" />
      </button>
      <span
        aria-live="polite"
        className="min-w-7 text-center text-[17px] font-semibold text-app-neutral-800"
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
        onClick={increase}
        disabled={busy}
        aria-label="Add one more"
        className={button}
      >
        <QuantityPlusIcon className="h-6 w-6" />
      </button>
    </div>
  );
}

/**
 * Phones: buying in a bar fixed a little above the tabs (only for buyers). No price in it (Rabin, 2026-12-18: too
 * crowded beside two buttons); it sits at the top of the page.
 */
function PhoneBuyBar({ remedy, inStock }: { remedy: Remedy; inStock: boolean }) {
  const { canBuy } = useRemedyCartLine(remedy);
  if (!canBuy) return null;
  return (
    <>
      <div aria-hidden className="h-[84px] lg:hidden" />
      <div className="fixed inset-x-0 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-30 border-t border-[#E8D5C4] bg-[#FFFAE6] px-4 py-2.5 shadow-[0_-4px_14px_rgba(114,10,11,0.08)] lg:hidden">
        <BuyActions remedy={remedy} inStock={inStock} />
      </div>
    </>
  );
}

/** Swipeable on phones (scroll snap) with dots; thumbnails and arrows on desktop; tap for full screen. */
function Gallery({ media, name }: { media: RemedyMedia[]; name: string }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);

  // Which slide is in view while swiping.
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const onScroll = () => setActive(Math.round(node.scrollLeft / Math.max(node.clientWidth, 1)));
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => node.removeEventListener('scroll', onScroll);
  }, []);
  const go = (i: number) => {
    const node = track.current;
    if (!node) return;
    const next = (i + media.length) % media.length;
    node.scrollTo({ left: next * node.clientWidth, behavior: 'smooth' });
    setActive(next);
  };

  if (media.length === 0) {
    return (
      <div className="-mx-4 flex aspect-[1/0.8] items-center justify-center bg-[#F1DBD7] pb-5 text-[15px] text-[#949395] lg:mx-0 lg:aspect-square lg:rounded-2xl lg:pb-0">
        No image available
      </div>
    );
  }

  return (
    <div className="-mx-4 flex flex-col lg:mx-0 lg:gap-3">
      <div className="relative">
        <div
          ref={track}
          className="flex aspect-square snap-x snap-mandatory overflow-x-auto bg-[#F1DBD7] [scrollbar-width:none] lg:aspect-square lg:rounded-2xl [&::-webkit-scrollbar]:hidden"
        >
          {media.map((m, i) => (
            <button
              key={m.mediaId}
              type="button"
              onClick={() => setZoom(i)}
              aria-label={`View image ${i + 1} of ${media.length} full screen`}
              className="h-full w-full shrink-0 snap-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- backend media URLs */}
              <img
                src={m.url}
                alt={i === 0 ? name : ''}
                loading={i === 0 ? 'eager' : 'lazy'}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
        {media.length > 1 ? (
          <>
            {/* Phones: where you are, over the picture (above the card that overlaps its lower edge). */}
            <span className="absolute right-3 top-3 rounded-full bg-black/45 px-2.5 py-0.5 text-[12px] font-medium text-white lg:hidden">
              {active + 1}/{media.length}
            </span>
            <div
              className="absolute inset-x-0 bottom-8 flex items-center justify-center gap-1.5 lg:hidden"
              aria-hidden
            >
              {media.map((m, i) => (
                <span
                  key={m.mediaId}
                  className={clsx(
                    'h-[7px] rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.08)]',
                    i === active ? 'w-5 bg-white' : 'w-[7px] bg-white/60',
                  )}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => go(active - 1)}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-primary shadow lg:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(active + 1)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-primary shadow lg:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}
      </div>

      {media.length > 1 ? (
        <>
          <div className="hidden gap-2 lg:flex">
            {media.map((m, i) => (
              <button
                key={m.mediaId}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === active}
                className={clsx(
                  'h-16 w-16 overflow-hidden rounded-lg border-2',
                  i === active
                    ? 'border-primary'
                    : 'border-transparent opacity-70 hover:opacity-100',
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- backend media URLs */}
                <img src={m.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </>
      ) : null}

      <DialogPrimitive.Root open={zoom !== null} onOpenChange={open => !open && setZoom(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/95" />
          <DialogPrimitive.Content className="fixed inset-0 z-[91] flex items-center justify-center outline-none">
            <DialogPrimitive.Title className="sr-only">{name}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Full screen image
            </DialogPrimitive.Description>
            {zoom !== null && media[zoom] ? (
              // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
              <img
                src={media[zoom].url}
                alt=""
                className="max-h-[85dvh] max-w-full object-contain"
              />
            ) : null}
            {media.length > 1 && zoom !== null ? (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((zoom - 1 + media.length) % media.length)}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((zoom + 1) % media.length)}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            ) : null}
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
      <div className="-mx-4 aspect-square animate-pulse bg-[#efe6da] lg:mx-0 lg:rounded-2xl" />
      <div className="flex flex-col gap-3">
        <div className="h-8 w-1/3 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-7 w-3/4 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-[#efe6da]" />
        <div className="mt-4 h-24 w-full animate-pulse rounded bg-[#efe6da]" />
      </div>
    </div>
  );
}
