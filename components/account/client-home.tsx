'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Star, UsersRound } from 'lucide-react';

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
 * The app's free services on Home (Calendar is hidden there too). `note` shows on desktop only: phones keep the
 * app's small tiles.
 */
const FREE_SERVICES = [
  {
    label: 'Horoscope',
    note: 'Daily, weekly and monthly readings',
    href: '/client/horoscope',
    icon: '/images/client-home/horoscope.png',
  },
  {
    label: 'Kundali Chart',
    note: 'Your birth chart in seconds',
    href: '/client/kundali',
    icon: '/images/client-home/kundali.png',
  },
  {
    label: 'Matchmaking',
    note: 'Check compatibility for marriage',
    href: '/client/kundali-matching',
    icon: '/images/client-home/matchmaking.png',
  },
  {
    label: 'Astro Reports',
    note: 'Detailed reports on your chart',
    href: '/client/reports',
    icon: '/images/client-home/astro-reports.png',
  },
];

const WHY = [
  {
    label: 'Private & Confidential',
    note: 'Your chats and details stay between you and your astrologer.',
    icon: '/images/client-home/private.png',
  },
  {
    label: 'Verified Astrologers',
    note: 'Every astrologer is checked and approved before they consult.',
    icon: '/images/client-home/verified.png',
  },
  {
    label: 'Secured Payment',
    note: 'Every payment goes through a secure, trusted gateway.',
    icon: '/images/client-home/secure-payment.png',
  },
];

const sectionTitle =
  'font-app text-[20px] font-semibold text-app-primary-900 lg:text-[24px] lg:font-bold';
const viewAll =
  'shrink-0 whitespace-nowrap font-app text-[15px] text-primary underline-offset-2 hover:underline';
/** The app's cream card with a soft shadow; on desktop it lifts on hover. */
const card =
  'rounded-[20px] border border-app-primary-100 bg-app-secondary shadow-[0_8px_20px_-16px_rgba(92,56,23,0.6)] lg:bg-app-secondary/90 lg:transition lg:duration-200 lg:hover:-translate-y-0.5 lg:hover:border-app-primary-200 lg:hover:shadow-[0_14px_30px_-18px_rgba(92,56,23,0.55)]';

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
    // Phones: the app's 16px between sections (boss, 2026-12-16: compact like the app); desktop keeps its air.
    <div className="flex w-full flex-col gap-4 lg:gap-11">
      {/* No search bar under the greeting: it took too much room; Astro Connect has the search (desktop: top bar).
          No "Welcome back" line and a smaller greeting on phones (boss, 2026-12-16). */}
      <div className="lg:hidden">
        <h1 className="font-app text-[22px] font-bold leading-tight text-primary">
          {firstName ? `Namaste, ${firstName}` : 'Namaste'}
        </h1>
      </div>
      <WelcomeHero firstName={firstName} />

      {/* Where the app shows its location banner: under the greeting, above Online Astrologers. */}
      <HomeScreenBanner kind="client" />
      <PushBanner kind="client" />
      <FreeChatBanner pinned />

      <section>
        <div className="mb-3 flex items-center justify-between gap-3 lg:mb-4">
          <h2 className={`${sectionTitle} flex items-center gap-2`}>
            Online Astrologers
            {online.data ? (
              <span className="flex items-center gap-1 rounded-full bg-app-primary-800/10 px-2 py-0.5 text-sm text-primary">
                <UsersRound className="h-3.5 w-3.5" aria-hidden />
                {online.data.length}
              </span>
            ) : null}
          </h2>
          <Link href="/astrologers" className={viewAll}>
            View all
          </Link>
        </div>
        {online.isPending ? (
          <AvatarRowSkeleton />
        ) : online.data?.length ? (
          <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 lg:mx-0 lg:gap-6 lg:px-0">
            {online.data.map(a => (
              <li key={a._id} className="w-[80px] shrink-0 lg:w-[88px]">
                <AstrologerLink
                  astrologer={a}
                  className="flex flex-col items-center gap-2 text-center"
                >
                  <Avatar astrologer={a} size={72} online={isAstrologerOnline(a.status)} />
                  <span className="line-clamp-1 w-full font-app text-[14px] text-app-primary-900">
                    {name(a)}
                  </span>
                </AstrologerLink>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl border border-dashed border-app-primary-400 bg-app-secondary/70 px-4 py-5 font-app lg:gap-4 lg:px-6">
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-app-primary-800/10 text-primary lg:flex">
              <UsersRound className="h-6 w-6" aria-hidden />
            </span>
            <UsersRound className="h-5 w-5 shrink-0 text-app-primary-600 lg:hidden" aria-hidden />
            <p className="flex-1 text-[15px] text-app-primary-600 lg:font-semibold lg:text-app-primary-700">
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
        <h2 className={`${sectionTitle} mb-3 lg:mb-4`}>Free Services</h2>
        {/* Phones: the app's row of 110 x 130 tiles that slide sideways. Desktop: a grid of wide cards. */}
        <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible lg:px-0 2xl:grid-cols-4 [&::-webkit-scrollbar]:hidden">
          {FREE_SERVICES.map(s => (
            <li key={s.href} className="shrink-0">
              <Link
                href={s.href}
                className={`${card} group flex h-[130px] w-[110px] flex-col items-center justify-center gap-2 px-2 text-center transition-colors hover:bg-app-accent-100 lg:h-full lg:w-full lg:flex-row lg:justify-start lg:gap-4 lg:p-4 lg:text-left lg:hover:bg-app-secondary`}
              >
                <span className="flex shrink-0 items-center justify-center lg:h-[76px] lg:w-[76px] lg:rounded-2xl lg:bg-app-secondary">
                  <Image
                    src={s.icon}
                    alt=""
                    // The PNGs' own size; CSS scales them to 64 px tall.
                    width={160}
                    height={160}
                    className="h-[64px] object-contain lg:h-[56px]"
                    style={{ width: 'auto' }}
                  />
                </span>
                <span className="min-w-0 lg:flex-1">
                  <span className="block font-app text-[12px] text-primary lg:text-[16px] lg:font-bold">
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
        <div className="mb-3 flex items-center justify-between gap-3 lg:mb-4">
          <h2 className={sectionTitle}>Recommended Astrologers</h2>
          <Link href="/astrologers" className={viewAll}>
            View all
          </Link>
        </div>
        {recommended.isPending ? (
          <AvatarRowSkeleton cards />
        ) : recommended.data?.length ? (
          // One row that slides sideways at every width, like the app (desktop: arrows, wider cards).
          <ChipRow className="-my-3" rowClassName="gap-3 py-3 lg:gap-4">
            {recommended.data.map(a => {
              const tier = tierLabel(a.tier?.name);
              const style = tierStyle(a.tier?.name);
              const rating = a.averageRating ? a.averageRating.toFixed(1) : null;
              const years = a.yearsOfExperience ? `${a.yearsOfExperience} yrs` : null;
              return (
                <div key={a._id} className="w-[132px] shrink-0 lg:w-[200px]">
                  <AstrologerLink
                    astrologer={a}
                    className={`${card} flex h-full flex-col items-center gap-2 px-3 pb-4 pt-5 text-center lg:pb-5 lg:pt-6`}
                  >
                    <Avatar astrologer={a} size={84} online={isAstrologerOnline(a.status)} />
                    <span className="line-clamp-1 w-full font-app text-[15px] font-semibold text-app-primary-900 lg:text-[16px]">
                      {name(a)}
                    </span>
                    {rating || years ? (
                      <span className="flex items-center gap-1 font-app text-[12px] text-app-primary-600 lg:gap-1.5 lg:text-[13px]">
                        {rating ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Star
                              className="h-3.5 w-3.5 fill-app-primary-800 text-app-primary-800"
                              aria-hidden
                            />
                            {rating}
                          </span>
                        ) : null}
                        {rating && years ? <span aria-hidden>·</span> : null}
                        {years}
                      </span>
                    ) : null}
                    {tier ? (
                      <span
                        className="flex items-center gap-1 rounded-full px-2.5 py-0.5 font-app text-xs font-semibold"
                        style={{ backgroundColor: style.bg, color: style.text }}
                      >
                        <TierIcon name={a.tier?.name} className="h-3.5 w-3.5 shrink-0" />
                        {tier}
                      </span>
                    ) : null}
                  </AstrologerLink>
                </div>
              );
            })}
          </ChipRow>
        ) : (
          <p className="rounded-2xl border border-dashed border-app-primary-400 px-4 py-5 font-app text-[15px] text-app-primary-600">
            No astrologers recommended right now
          </p>
        )}
      </section>

      <section>
        <h2 className={`${sectionTitle} mb-3 lg:mb-4`}>Why Astro Sewa</h2>
        <ul className="grid grid-cols-3 gap-3 lg:gap-4">
          {WHY.map(w => (
            <li
              key={w.label}
              className="flex flex-col items-center gap-3 rounded-[20px] border border-app-primary-100 bg-app-secondary px-2 py-5 text-center shadow-[0_8px_20px_-16px_rgba(92,56,23,0.6)] lg:flex-row lg:items-start lg:gap-4 lg:bg-app-secondary/90 lg:px-6 lg:py-6 lg:text-left"
            >
              <Image
                src={w.icon}
                alt=""
                width={64}
                height={52}
                className="h-12 shrink-0 object-contain"
                style={{ width: 'auto' }}
              />
              <span>
                <span className="block font-app text-[14px] font-semibold leading-tight text-primary sm:text-[16px] lg:text-[17px] lg:font-bold">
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

function Avatar({
  astrologer,
  size,
  online,
}: {
  astrologer: Astrologer;
  size: number;
  online?: boolean;
}) {
  const photo =
    astrologer.user?.profilePicture?.thumbnail?.url || astrologer.user?.profilePicture?.url;
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-app-primary-100 font-app text-2xl font-semibold text-primary ring-2 ring-app-neutral-300">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          name(astrologer).charAt(0).toUpperCase()
        )}
      </span>
      {online ? (
        <span
          className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-app-secondary bg-app-green"
          aria-label="Online"
        />
      ) : null}
    </span>
  );
}

function AvatarRowSkeleton({ cards = false }: { cards?: boolean }) {
  return (
    <div className="flex gap-4 overflow-hidden" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          className={
            cards
              ? 'h-[170px] w-[132px] shrink-0 animate-pulse rounded-[20px] bg-app-neutral-200'
              : 'h-[72px] w-[72px] shrink-0 animate-pulse rounded-full bg-app-neutral-200'
          }
        />
      ))}
    </div>
  );
}
