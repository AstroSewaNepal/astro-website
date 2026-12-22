import Link from 'next/link';
import {
  Award,
  CalendarDays,
  GraduationCap,
  Languages,
  MessageCircle,
  Phone,
  Star,
} from 'lucide-react';
import clsx from 'clsx';

import { AstrologerCardMenu } from '@/components/astrologers/astrologer-card-menu';
import { RatingStars } from '@/components/astrologers/rating-stars';
import { VerifiedBadge } from '@/components/astrologers/verified-badge';
import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import {
  formatCurrency,
  getDisplayLanguages,
  getLowestPackage,
} from '@/components/pages/landing/talk-to-our-astrologer/utils';
import { tagNames, tierLabel, tierStyle } from '@/lib/astrologers/profile';
import { isAstrologerOnline } from '@/lib/astrologers/status';
import { TierIcon } from '@/components/astrologers/tier-icon';
import { ChipRow } from '@/components/shared/chip-row';

/**
 * Astro Connect card for tablet and desktop (phones use the app's AstrologerAppCard): photo with the online dot and
 * tier, name, rating, experience and languages; expertise chips; the cheapest price with Schedule / Connect Now.
 * Same links as the phone card: the profile, the packages, or the open free chat.
 */
export function AstrologerGridCard({
  astrologer,
  href,
  bookHref = href,
  freeChatHref,
  menuExtra,
}: {
  astrologer: Astrologer;
  /** One more action in the card's menu, above Report (My Following: Unfollow). */
  menuExtra?: React.ComponentProps<typeof AstrologerCardMenu>['extra'];
  /** The profile. */
  href?: string;
  /** Schedule / Connect Now (the packages). */
  bookHref?: string;
  /** Set while the free chat is open: Connect Now becomes Free chat. */
  freeChatHref?: string;
}) {
  const name = astrologer.user?.fullName?.trim() || 'Astrologer';
  const photo =
    astrologer.user?.profilePicture?.thumbnail?.url || astrologer.user?.profilePicture?.url;
  const online = isAstrologerOnline(astrologer.status);
  const tier = tierLabel(astrologer.tier?.name);
  const badge = tierStyle(astrologer.tier?.name);
  const rating = astrologer.averageRating ?? 0;
  const years = astrologer.yearsOfExperience;
  const skills = tagNames(astrologer.tags, 'skill');
  const expertise = tagNames(astrologer.tags, 'expertise');

  const cheapest = getLowestPackage(astrologer.packages);
  const free = cheapest?.discountedPrice?.value === 0;
  const discounted = (cheapest?.discountPercent ?? 0) > 0;

  return (
    <article className="group relative flex h-full flex-col rounded-[22px] border border-app-primary-100 bg-app-secondary p-5 shadow-[0_10px_26px_-20px_rgba(92,56,23,0.6)] transition duration-200 hover:-translate-y-0.5 hover:border-app-primary-200 hover:shadow-[0_18px_36px_-22px_rgba(92,56,23,0.7)]">
      {/* Report / Block, as on the profile (boss, 2026-12-18): outside the profile link, in the top right corner. */}
      {astrologer.user?._id ? (
        <AstrologerCardMenu
          astrologerUserId={astrologer.user._id}
          extra={menuExtra}
          name={name}
          triggerClassName="absolute right-2.5 top-3.5 z-[1] flex h-8 w-8 items-center justify-center rounded-full text-app-primary-800 outline-none transition-colors hover:bg-app-primary-800/10 focus-visible:ring-2 focus-visible:ring-app-primary-400"
        />
      ) : null}
      <MaybeLink href={href} className="flex items-start gap-4">
        {/* The photo with its tier chip, and the stars under them as on the phone card (boss, 2026-12-18: fills the
            space under the photo). */}
        <span className="flex shrink-0 flex-col items-center gap-3.5">
          <span className="relative block h-[84px] w-[84px] shrink-0">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-app-primary-100 font-app text-2xl font-semibold text-primary ring-2 ring-app-neutral-300">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
                <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </span>
            {online ? (
              <span
                className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full border-2 border-app-secondary bg-app-green"
                aria-label="Online"
              />
            ) : null}
            {tier ? (
              <span
                className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-px font-app text-[10px] font-semibold"
                style={{ backgroundColor: badge.bg, color: badge.text }}
              >
                <TierIcon name={astrologer.tier?.name} className="h-3 w-3 shrink-0" />
                {tier}
              </span>
            ) : null}
          </span>
          <RatingStars rating={rating} size={14} />
        </span>

        <span className="min-w-0 flex-1 pt-1 font-app">
          {/* Right padding keeps the name clear of the ⋮ in the corner. */}
          <span className="flex min-w-0 items-center gap-1.5 pr-6">
            <span className="truncate text-[17px] font-bold text-app-primary-800">{name}</span>
            {astrologer.isAstrologerActive ? <VerifiedBadge size={15} /> : null}
          </span>
          <span className="mt-1 flex items-center gap-2 text-[13px] text-app-primary-700">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Star className="h-3.5 w-3.5 fill-app-primary-800 text-app-primary-800" aria-hidden />
              {rating ? rating.toFixed(1) : 'New'}
            </span>
            {years ? (
              <>
                <span aria-hidden className="text-app-primary-200">
                  •
                </span>
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5 text-primary" aria-hidden />
                  {years} yrs
                </span>
              </>
            ) : null}
          </span>
          <span className="mt-1.5 flex min-w-0 items-center gap-1 text-[13px] text-app-primary-600">
            <Languages className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
            <span className="truncate">
              {getDisplayLanguages(astrologer.tags, astrologer.language)}
            </span>
          </span>
          {skills.length ? (
            <span className="mt-1 flex min-w-0 items-center gap-1 text-[13px] text-app-primary-600">
              <Award className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
              {/* Slides sideways like the app's line, with a small arrow for the mouse (boss, 2026-12-22). */}
              <ChipRow contained small className="flex-1" rowClassName="whitespace-nowrap">
                {skills.join(', ')}
              </ChipRow>
            </span>
          ) : null}
        </span>
      </MaybeLink>

      {/* Every expertise in one sliding row (no "+N"), with a fade and small arrows where there's more (boss,
          2026-12-17). */}
      {expertise.length ? (
        <ChipRow contained small className="mt-4" rowClassName="gap-1.5">
          {expertise.map(chip => (
            <span
              key={chip}
              className="shrink-0 whitespace-nowrap rounded-full bg-app-primary-800/[0.07] px-2.5 py-1 font-app text-[12px] font-semibold text-app-primary-800"
            >
              {chip}
            </span>
          ))}
        </ChipRow>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="flex items-end justify-between gap-3 border-t border-dashed border-app-primary-100 pt-3 font-app">
          {cheapest ? (
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
              {discounted && !free ? (
                <span className="text-[12px] text-app-neutral-500 line-through">
                  {formatCurrency(cheapest.cost?.currency, cheapest.cost?.value)}
                </span>
              ) : null}
              <span className="text-[20px] font-extrabold leading-none text-app-primary-800">
                {free
                  ? 'Free'
                  : formatCurrency(
                      cheapest.discountedPrice?.currency ?? cheapest.cost?.currency,
                      cheapest.discountedPrice?.value,
                    )}
              </span>
              {!free && cheapest.consultationMinutes ? (
                <span className="text-[12px] text-app-primary-600">
                  / {cheapest.consultationMinutes} min
                </span>
              ) : null}
            </p>
          ) : (
            <p className="text-[13px] text-app-primary-600">No packages yet</p>
          )}
          {discounted && !free ? (
            <span className="shrink-0 rounded-full bg-app-green/15 px-2 py-0.5 text-[11px] font-bold text-app-green">
              {Math.round(cheapest?.discountPercent ?? 0)}% off
            </span>
          ) : null}
        </div>

        {/* Both open the packages, like the app's card. Schedule is the solid one, as on the app card (boss,
            2026-12-17). */}
        <div className="mt-3 flex gap-2">
          <Action href={bookHref} primary label={`Schedule session with ${name}`}>
            <CalendarDays className="h-4 w-4" aria-hidden />
            Schedule
          </Action>
          {freeChatHref ? (
            <Action href={freeChatHref} label={`Free chat with ${name}`}>
              <MessageCircle className="h-4 w-4" aria-hidden />
              Free chat
            </Action>
          ) : (
            <Action href={bookHref} label={`Connect with ${name}`}>
              <Phone className="h-4 w-4" aria-hidden />
              Connect Now
            </Action>
          )}
        </div>
      </div>
    </article>
  );
}

function MaybeLink({
  href,
  className,
  children,
}: {
  href?: string;
  className?: string;
  children: React.ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function Action({
  href,
  primary = false,
  label,
  children,
}: {
  href?: string;
  primary?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className = clsx(
    'flex h-10 flex-1 items-center justify-center gap-2 rounded-full font-app text-[14px] font-semibold transition-colors',
    primary
      ? 'bg-primary text-white hover:bg-app-primary-900'
      : 'border border-primary/50 text-primary hover:bg-primary/[0.06]',
  );
  if (!href) {
    return (
      <span className={className} aria-label={label}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={className} aria-label={label}>
      {children}
    </Link>
  );
}
