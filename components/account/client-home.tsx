'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Star, UsersRound } from 'lucide-react';

import { UsersIcon } from '@/components/account/app-icons';

import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import { HomeScreenBanner } from '@/components/pwa/home-screen-banner';
import { PushBanner } from '@/components/pwa/push-banner';
import { FreeChatBanner } from '@/components/booking/free-chat-banner';
import { AstroChakraImage } from '@/components/images';
import { ChipRow } from '@/components/shared/chip-row';
import { useBackendClient } from '@/hooks/use-backend-client';
import { profilePath } from '@/lib/astrologers/list';
import { tierLabel, tierStyle } from '@/lib/astrologers/profile';
import { isAstrologerOnline } from '@/lib/astrologers/status';
import { TierIcon } from '@/components/astrologers/tier-icon';

// Home shows no prices, so like the app it asks for Nepal right away instead of waiting for the buyer's country.
const HOME_COUNTRY = 'NP';
const LIMIT = 10;

/**
 * The app's free services on Home (Calendar is hidden there too), with its labels. The pictures are the app's own
 * SVGs at 3x; `box` is the square the app draws each one in (its `size`), `w` x `h` the picture's own pixels. `note`
 * shows on desktop only: phones keep the app's small tiles.
 */
const FREE_SERVICES = [
  {
    label: 'Horoscope',
    note: 'Daily, weekly and monthly readings',
    href: '/client/horoscope',
    icon: '/images/client-home/horoscope.webp',
    box: 99,
    w: 297,
    h: 297,
  },
  {
    label: 'Kundali Chart',
    note: 'Your birth chart in seconds',
    href: '/client/kundali',
    icon: '/images/client-home/kundali.webp',
    box: 98,
    w: 294,
    h: 223,
  },
  {
    label: 'Kundali Match',
    note: 'Check compatibility for marriage',
    href: '/client/kundali-matching',
    icon: '/images/client-home/matchmaking.webp',
    box: 100,
    w: 300,
    h: 300,
  },
  {
    label: 'Astro Reports',
    note: 'Detailed reports on your chart',
    href: '/client/reports',
    icon: '/images/client-home/astro-reports.webp',
    box: 98,
    w: 294,
    h: 285,
  },
];

const WHY = [
  {
    label: 'Private & Confidential',
    note: 'Your chats and details stay between you and your astrologer.',
    icon: '/images/client-home/private.webp',
    w: 150,
    h: 119,
  },
  {
    label: 'Verified Astrologers',
    note: 'Every astrologer is checked and approved before they consult.',
    icon: '/images/client-home/verified.webp',
    w: 141,
    h: 150,
  },
  {
    label: 'Secured Payment',
    note: 'Every payment goes through a secure, trusted gateway.',
    icon: '/images/client-home/secure-payment.webp',
    w: 119,
    h: 150,
  },
];

// Phones copy the app's Home value by value (ap src/screens/Client/Home, boss 2026-12-18): sizes, weights, gaps and
// colours below are its StyleSheet numbers, so change them there first. Desktop (lg:) keeps its own layout.

/** The app's section header: title h3-semibold (20/26) in primary800, 16 px above the content. */
const sectionHeader = 'mb-4 flex items-center justify-between gap-3';
const sectionTitle =
  'font-app text-[20px] font-semibold leading-[26px] text-app-primary-800 lg:text-[24px] lg:font-bold lg:leading-normal';
/** "View All": body-m-medium (14/20) in primary800, 2 px in from the edge. */
const viewAll =
  'shrink-0 whitespace-nowrap pr-0.5 font-app text-[14px] font-medium leading-5 text-app-primary-800 underline-offset-2 hover:underline lg:text-[15px]';
/** The app's sideways lists: 6 px between items, cut at the left page edge, running off the right edge of the screen. */
const sideList =
  '-mr-4 flex gap-1.5 overflow-x-auto pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
/** Desktop only: the cream card with a soft shadow that lifts on hover (the app's cards are flat). */
const desktopCard =
  'lg:rounded-[20px] lg:border-app-primary-100 lg:bg-app-secondary/90 lg:shadow-[0_8px_20px_-16px_rgba(92,56,23,0.6)] lg:transition lg:duration-200 lg:hover:-translate-y-0.5 lg:hover:border-app-primary-200 lg:hover:shadow-[0_14px_30px_-18px_rgba(92,56,23,0.55)]';
/** The app's empty box (no one online, no one recommended): 100 px tall, centred, thin primary200 line. */
const emptyBox =
  'flex h-[100px] items-center justify-center gap-2.5 rounded-2xl border border-app-primary-200 bg-app-secondary px-4 font-app';
const emptyText = 'text-[14px] font-medium leading-5 text-app-primary-600';

/**
 * Client home, as the app's HomeContent: online astrologers, free services, recommended astrologers, why us.
 * Phones follow the app; desktop adds the welcome banner and uses grids instead of sideways rows.
 */
export function ClientHome({ firstName }: { firstName?: string }) {
  const backend = useBackendClient();
  const list = (online: boolean) =>
    backend.get<Astrologer[]>(
      `/astrologer-details?page=1&limit=${LIMIT}&countryCode=${HOME_COUNTRY}${online ? '&isOnline=true' : ''}`,
    );
  // Separate query, as the app: the recommended list is the top 10 by rating, so it can miss someone who is online.
  const online = useQuery({
    queryKey: ['astrologers', 'home', 'online'],
    queryFn: () => list(true),
  });
  const recommended = useQuery({
    queryKey: ['astrologers', 'home', 'recommended'],
    queryFn: () => list(false),
  });

  return (
    // Phones: the app's 16px between sections and 24 px above the first (the shell gives 8); desktop keeps its air.
    // The free chat banner, when it comes first (child 1 is the desktop-only greeting), sits 12 px under the header
    // like the app's, not 32 (boss, 2026-12-20).
    // `data-paper-cream`: the app's Home has a cream base under its paper (see AccountShell).
    <div
      data-paper-cream
      className="flex w-full flex-col gap-4 max-lg:pt-4 lg:gap-11 max-lg:[&>[data-free-chat-strip]:nth-child(2)]:-mt-5"
    >
      {/* Phones have no greeting, like the app (boss, 2026-12-18); desktop keeps its welcome banner. */}
      <WelcomeHero firstName={firstName} />

      {/* Where the app shows its location banner: under the greeting, above Online Astrologers. */}
      <HomeScreenBanner kind="client" />
      <PushBanner kind="client" />
      <FreeChatBanner pinned />

      <section>
        <div className={sectionHeader}>
          <h2 className={`${sectionTitle} flex items-center gap-2`}>
            Online Astrologers
            {online.data ? (
              // The app's count: a thin maroon outline, 12 px icon, 10 px semibold number on a 20 px line.
              <span className="flex items-center gap-1 rounded-xl border border-app-primary-800 px-1.5 py-0.5 text-[10px] font-semibold leading-5 text-app-primary-800">
                <UsersIcon className="h-3 w-3" />
                {online.data.length}
              </span>
            ) : null}
          </h2>
          <Link href="/astrologers" className={viewAll}>
            View All
          </Link>
        </div>
        {online.isPending ? (
          <AvatarRowSkeleton />
        ) : online.data?.length ? (
          <ul className={`${sideList} lg:mr-0 lg:gap-6 lg:pr-0`}>
            {online.data.map(a => (
              <li key={a._id} className="w-[75px] shrink-0 lg:w-[88px]">
                <AstrologerLink astrologer={a} className="flex flex-col items-center text-center">
                  <Avatar
                    astrologer={a}
                    size={72}
                    online={isAstrologerOnline(a.status)}
                    border="border border-app-primary-400"
                  />
                  <span className="mt-3 w-full truncate font-app text-[14px] font-semibold leading-5 text-app-primary-800">
                    {name(a)}
                  </span>
                </AstrologerLink>
              </li>
            ))}
          </ul>
        ) : (
          <div
            className={`${emptyBox} lg:h-auto lg:justify-start lg:gap-4 lg:border-dashed lg:border-app-primary-400 lg:bg-app-secondary/70 lg:px-6 lg:py-5`}
          >
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-app-primary-800/10 text-primary lg:flex">
              <UsersRound className="h-6 w-6" aria-hidden />
            </span>
            {/* The app's users.svg keeps its own maroon whatever colour it is given. */}
            <UsersIcon className="h-5 w-5 shrink-0 text-app-primary-800 lg:hidden" />
            <p
              className={`${emptyText} lg:flex-1 lg:text-[15px] lg:font-semibold lg:text-app-primary-700`}
            >
              No one&apos;s online right now
              <span className="hidden text-[14px] font-normal text-app-primary-500 lg:block">
                You can still book a time with any astrologer.
              </span>
            </p>
            <Link
              href="/astrologers"
              className="hidden shrink-0 items-center gap-1.5 rounded-full border border-primary/40 px-4 py-2 text-[14px] font-semibold text-primary transition-colors hover:bg-primary hover:text-white lg:inline-flex"
            >
              Browse astrologers
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        )}
      </section>

      <section>
        <div className={sectionHeader}>
          <h2 className={sectionTitle}>Free Services</h2>
          <Link href="/free-services" className={viewAll}>
            View All
          </Link>
        </div>
        {/* Phones: the app's row of 110 x 130 tiles that slide sideways (thin maroon line, 16 px corners, the
            picture nearly filling the tile, 2 px above its 12 px label). Desktop: a grid of wide cards. */}
        <ul
          className={`${sideList} lg:mr-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible lg:pr-0 2xl:grid-cols-4`}
        >
          {FREE_SERVICES.map(s => (
            <li key={s.href} className="shrink-0">
              <Link
                href={s.href}
                className={`${desktopCard} group flex h-[130px] w-[110px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-app-primary-800 bg-app-secondary text-center max-lg:active:opacity-60 lg:h-full lg:w-full lg:flex-row lg:justify-start lg:gap-4 lg:p-4 lg:text-left lg:hover:bg-app-secondary`}
              >
                <span
                  className="flex h-[var(--box)] w-[var(--box)] shrink-0 items-center justify-center lg:h-[76px] lg:w-[76px] lg:rounded-2xl lg:bg-app-secondary"
                  style={{ '--box': `${s.box}px` } as React.CSSProperties}
                >
                  <Image
                    src={s.icon}
                    alt=""
                    width={s.w}
                    height={s.h}
                    className="h-full w-full object-contain lg:h-[56px] lg:w-auto"
                  />
                </span>
                <span className="min-w-0 lg:flex-1">
                  <span className="block font-app text-[12px] leading-5 text-app-primary-800 lg:text-[16px] lg:font-bold lg:leading-normal">
                    {s.label}
                  </span>
                  <span className="hidden font-app text-[13px] leading-snug text-app-primary-600 lg:block">
                    {s.note}
                  </span>
                </span>
                <ArrowRight
                  className="hidden h-4 w-4 shrink-0 text-primary/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary lg:block"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className={sectionHeader}>
          <h2 className={sectionTitle}>Recommended Astrologers</h2>
          <Link href="/astrologers" className={viewAll}>
            View All
          </Link>
        </div>
        {recommended.isPending ? (
          <AvatarRowSkeleton cards />
        ) : recommended.data?.length ? (
          // One row that slides sideways at every width, like the app (desktop: arrows, wider cards).
          <ChipRow
            className="lg:-my-3"
            rowClassName="gap-1.5 max-lg:ml-0 max-lg:pl-0 lg:gap-4 lg:py-3"
          >
            {recommended.data.map(a => {
              const tier = tierLabel(a.tier?.name);
              const style = tierStyle(a.tier?.name);
              const rating = a.averageRating ? a.averageRating.toFixed(1) : null;
              const years = a.yearsOfExperience ? `${a.yearsOfExperience} yrs` : null;
              return (
                <div key={a._id} className="w-[132px] shrink-0 lg:w-[200px]">
                  <AstrologerLink
                    astrologer={a}
                    className={`${desktopCard} flex h-full flex-col items-center gap-2 rounded-[20px] border border-app-primary-100 bg-app-secondary px-3 pb-4 pt-5 text-center max-lg:active:opacity-80 lg:pb-5 lg:pt-6`}
                  >
                    <Avatar
                      astrologer={a}
                      size={84}
                      online={isAstrologerOnline(a.status)}
                      border="border-2 border-app-neutral-300"
                    />
                    <span className="w-full truncate font-app text-[15px] font-semibold leading-5 text-app-primary-900 lg:text-[16px]">
                      {name(a)}
                    </span>
                    {rating || years ? (
                      <span className="flex items-center gap-1 font-app text-[12px] leading-4 text-app-primary-600 lg:gap-1.5 lg:text-[13px]">
                        {rating ? <SolidStar className="h-3 text-app-primary-800" /> : null}
                        {rating}
                        {rating && years ? <span aria-hidden>·</span> : null}
                        {years ? <span>{years}</span> : null}
                      </span>
                    ) : null}
                    {tier ? (
                      <span
                        className="flex max-w-full items-center gap-1 rounded-full px-2.5 py-[3px] font-app text-[12px] font-semibold leading-4"
                        style={{ backgroundColor: style.bg, color: style.text }}
                      >
                        <TierIcon name={a.tier?.name} className="h-[13px] w-[13px] shrink-0" />
                        <span className="truncate">{tier}</span>
                      </span>
                    ) : null}
                  </AstrologerLink>
                </div>
              );
            })}
          </ChipRow>
        ) : (
          <div className={emptyBox}>
            <Star
              className="h-5 w-5 shrink-0 fill-app-primary-400 text-app-primary-400"
              aria-hidden
            />
            <p className={emptyText}>No astrologers recommended right now</p>
          </div>
        )}
      </section>

      <section>
        <div className={sectionHeader}>
          <h2 className={sectionTitle}>Why Astro Sewa</h2>
        </div>
        {/* Phones: the app's three cards (primary400 line, 16 px corners, a 50 px picture, 12 px above 16/22 bold
            text). The app's 16 px only fits "Confidential" from 384 px screens up (it is 5.66 em wide) and breaks the
            word below that; here the text shrinks with the card instead, so the word stays whole. */}
        <ul className="grid grid-cols-3 gap-3 lg:gap-4">
          {WHY.map(w => (
            <li
              key={w.label}
              className="@container flex min-h-[96px] min-w-0 flex-col items-center gap-3 rounded-2xl border border-app-primary-400 bg-app-secondary px-2 py-4 text-center lg:flex-row lg:items-start lg:gap-4 lg:rounded-[20px] lg:border-app-primary-100 lg:bg-app-secondary/90 lg:px-6 lg:py-6 lg:text-left lg:shadow-[0_8px_20px_-16px_rgba(92,56,23,0.6)]"
            >
              <Image
                src={w.icon}
                alt=""
                width={w.w}
                height={w.h}
                className="h-[50px] w-[50px] shrink-0 object-contain lg:h-12 lg:w-auto"
              />
              <span className="min-w-0 max-w-full">
                <span className="block break-words font-app text-[length:min(16px,calc(100cqw/5.68))] font-bold leading-[1.375] text-app-primary-800 lg:text-[17px] lg:leading-tight">
                  {w.label}
                </span>
                <span className="mt-1 hidden font-app text-[14px] leading-snug text-app-primary-600 lg:block">
                  {w.note}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Desktop greeting: the brand's maroon banner with the zodiac wheel, and the two main ways in. */
function WelcomeHero({ firstName }: { firstName?: string }) {
  return (
    <section className="relative hidden overflow-hidden rounded-[28px] bg-gradient-to-br from-[#8c1517] via-app-primary-800 to-[#3f0506] px-10 py-10 text-white shadow-[0_24px_50px_-28px_rgba(63,5,6,0.9)] lg:block xl:px-12">
      {/* Zodiac wheel in gold, slowly turning (still for reduced motion). */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 top-1/2 h-[380px] w-[380px] -translate-y-1/2 bg-app-accent-400 opacity-20 [mask-repeat:no-repeat] [mask-size:contain] motion-safe:animate-[spin_120s_linear_infinite]"
        style={{ maskImage: `url(${AstroChakraImage.src})` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-app-accent-400/10 blur-3xl"
      />
      <div className="relative max-w-[560px]">
        <p className="inline-flex rounded-full bg-white/10 px-3 py-1 font-app text-[13px] font-semibold tracking-wide text-app-accent-400">
          Welcome back
        </p>
        <h1 className="mt-4 font-app text-[40px] font-bold leading-tight">
          {firstName ? `Namaste, ${firstName}` : 'Namaste'}
        </h1>
        <p className="mt-2 font-app text-[17px] leading-relaxed text-white/80">
          Guidance from verified Vedic astrologers, whenever you need it.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/astrologers"
            className="inline-flex items-center gap-2 rounded-full bg-app-accent-400 px-6 py-3 font-app text-[15px] font-bold text-app-primary-900 shadow-[0_10px_24px_-12px_rgba(243,196,107,0.9)] transition-transform hover:-translate-y-0.5"
          >
            Talk to an astrologer
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            href="/client/kundali"
            className="inline-flex items-center rounded-full border border-white/40 px-6 py-3 font-app text-[15px] font-semibold text-white transition-colors hover:bg-white/10"
          >
            Free Kundali
          </Link>
        </div>
      </div>
    </section>
  );
}

const name = (a: Astrologer) => a.user?.fullName?.trim() || 'Astrologer';

function AstrologerLink({
  astrologer,
  className,
  children,
}: {
  astrologer: Astrologer;
  className: string;
  children: React.ReactNode;
}) {
  const id = astrologer.user?._id;
  if (!id) return <div className={className}>{children}</div>;
  return (
    <Link href={profilePath(id)} className={className}>
      {children}
    </Link>
  );
}

/** The app's initials (AstrologerAvatar): the first letters of up to two words. */
const initials = (fullName: string) =>
  fullName
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

/**
 * The app's AstrologerAvatar: a grey (neutral300) circle with the photo or dark bold initials, the caller's border,
 * and the online dot at the top right (a fifth of the size, white ring).
 */
function Avatar({
  astrologer,
  size,
  online,
  border,
}: {
  astrologer: Astrologer;
  size: number;
  online?: boolean;
  border: string;
}) {
  const photo =
    astrologer.user?.profilePicture?.thumbnail?.url || astrologer.user?.profilePicture?.url;
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full bg-app-neutral-300 font-app text-[24px] font-bold leading-8 text-app-neutral-800 ${border}`}
      style={{ width: size, height: size }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
        <img
          src={photo}
          alt=""
          className="absolute inset-0 h-full w-full rounded-full object-cover"
        />
      ) : (
        initials(name(astrologer))
      )}
      {online ? (
        <span
          className="absolute right-0.5 top-0.5 z-[1] rounded-full border-[3px] border-white bg-app-green"
          style={{ width: size * 0.2, height: size * 0.2 }}
          aria-label="Online"
        />
      ) : null}
    </span>
  );
}

/** The app's rating star (FontAwesome 6 solid "star"), in the text colour. */
function SolidStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 576 512" className={className} fill="currentColor" aria-hidden>
      <path d="M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z" />
    </svg>
  );
}

function AvatarRowSkeleton({ cards = false }: { cards?: boolean }) {
  return (
    <div className="-mr-4 flex gap-1.5 overflow-hidden lg:mr-0 lg:gap-4" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          className={
            cards
              ? 'h-[196px] w-[132px] shrink-0 animate-pulse rounded-[20px] bg-app-neutral-200'
              : 'h-[100px] w-[75px] shrink-0 animate-pulse rounded-2xl bg-app-neutral-200'
          }
        />
      ))}
    </div>
  );
}
