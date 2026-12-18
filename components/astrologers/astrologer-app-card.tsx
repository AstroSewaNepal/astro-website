import Link from 'next/link';
import clsx from 'clsx';

import {
  CallIcon,
  ChatIcon,
  EventsIcon,
  GraduationCapIcon,
  LanguageLineIcon,
  SpecialistServiceIcon,
  TrophyOutlineIcon,
} from '@/components/astrologers/app-card-icons';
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

// Copied value by value from the app's AstrologerNewCard (ap src/components/Astrologer/AstrologerNewCard.tsx, boss
// 2026-12-18): sizes, weights, gaps and colours are its StyleSheet numbers, so change them there first.

/** A line that slides sideways instead of being cut off (the app's horizontal ScrollView rows). */
const slideRow =
  'min-w-0 flex-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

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
 * The app's AstrologerNewCard (Astro Connect list on phones): photo + stars on the left; name, languages, skills and
 * expertise (one 20 px line each, 4 px apart), experience and the cheapest price on the right; a dashed line, then
 * Schedule / Connect Now. Connect Now reads Free chat while the client's free chat is open with this astrologer
 * (hooks/use-free-chat).
 */
export function AstrologerAppCard({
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
  const tier = tierLabel(astrologer.tier?.name);
  const badge = tierStyle(astrologer.tier?.name);
  const cheapest = getLowestPackage(astrologer.packages);
  const free = cheapest?.discountedPrice?.value === 0;
  const skills = tagNames(astrologer.tags, 'skill');
  const expertise = tagNames(astrologer.tags, 'expertise');
  const years = astrologer.yearsOfExperience;

  return (
    <article className="rounded-2xl border border-app-primary-400 bg-app-secondary p-2 font-app">
      {/* 8 px more on the right: the app's row ends with an empty 0 px column, which still takes its 8 px gap. */}
      <div className="flex gap-2 pr-2">
        {/* 80 px photo, the tier chip centred on its bottom edge, the stars 16 px under the photo. */}
        <MaybeLink href={href} className="flex shrink-0 flex-col items-center gap-4">
          <span className="relative flex h-[80px] w-[80px] items-center justify-center rounded-full bg-app-neutral-300 text-[24px] font-bold leading-8 text-app-neutral-800">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
              <img
                src={photo}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full rounded-full object-cover"
              />
            ) : (
              initials(name)
            )}
            {isAstrologerOnline(astrologer.status) ? (
              <span
                className="absolute right-0.5 top-0.5 z-[1] h-4 w-4 rounded-full border-[3px] border-white bg-app-green"
                aria-label="Online"
              />
            ) : null}
            {tier ? (
              <span
                className="absolute left-1/2 top-[68px] flex h-6 -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-[20px] px-2.5 text-[9px] font-semibold leading-3"
                style={{ backgroundColor: badge.bg, color: badge.text }}
              >
                <TierIcon name={astrologer.tier?.name} className="h-4 w-4 shrink-0" />
                {tier}
              </span>
            ) : null}
          </span>
          <RatingStars rating={astrologer.averageRating ?? 0} />
        </MaybeLink>

        <div className="@container flex min-w-0 flex-1 flex-col gap-1 text-[14px] font-semibold leading-5 text-app-neutral-800">
          <div className="flex min-w-0 items-center gap-1">
            <MaybeLink href={href} className="flex min-w-0 flex-1 items-center gap-1">
              {astrologer.isAstrologerActive ? <VerifiedBadge size={13} /> : null}
              <span className={`${slideRow} text-[16px] leading-[22px] text-app-primary-800`}>
                {name}
              </span>
            </MaybeLink>
            {/* Report / Block, as on the profile (boss, 2026-12-18): in the card's top right corner, where the app's
                card has its top-right slot. Negative margins keep the name line at 22 px. */}
            {astrologer.user?._id ? (
              <AstrologerCardMenu
                astrologerUserId={astrologer.user._id}
                extra={menuExtra}
                name={name}
                triggerClassName="-my-1 -mr-2 shrink-0 rounded-full p-1 text-app-primary-800 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
              />
            ) : null}
          </div>
          <div>
            <Row icon={LanguageLineIcon}>
              <span className="min-w-0 flex-1 truncate">
                {getDisplayLanguages(astrologer.tags, astrologer.language)}
              </span>
            </Row>
            <Row icon={SpecialistServiceIcon}>
              <span className={slideRow}>{skills.join(', ') || '-'}</span>
            </Row>
            {/* The app's trophy is an icon-font glyph: its text box makes this line 21 px tall (measured on a phone). */}
            <Row icon={TrophyOutlineIcon} className="h-[21px]">
              <span className={slideRow}>{expertise.join(', ') || '-'}</span>
            </Row>
            {/* The app's last line: experience left, price right. It fits from about 372 px screens up; the app lets
                it spill out of the card below that. Here it first takes the spare 8 px on the right, then drops
                " exp", then the minutes, so nothing is cut off or sticks out on small phones. */}
            <div className="-mr-2 flex items-center">
              <div className="mr-2 flex min-w-0 flex-1 items-center gap-2">
                <GraduationCapIcon className="h-4 w-4 shrink-0 text-app-primary-800" />
                <span className="truncate">
                  {years ? (
                    <>
                      {years} years<span className="@max-[227px]:hidden"> exp</span>
                    </>
                  ) : (
                    '-'
                  )}
                </span>
              </div>
              {cheapest ? (
                // The app's small button: at least 70 px wide, 24 px tall.
                <span className="flex min-w-[70px] shrink-0 items-center justify-center whitespace-nowrap rounded-[25px] bg-app-primary-800 px-2.5 py-0.5 text-app-secondary">
                  {free
                    ? 'Free'
                    : formatCurrency(
                        cheapest.discountedPrice?.currency ?? cheapest.cost?.currency,
                        cheapest.discountedPrice?.value,
                      )}
                  {!free && cheapest.consultationMinutes ? (
                    <span className="whitespace-pre text-[10px] @max-[189px]:hidden">
                      {' '}
                      / {cheapest.consultationMinutes}m
                    </span>
                  ) : null}
                </span>
              ) : null}
              {/* The spare 8 px: the first thing to give way. */}
              <span className="w-2 shrink-[9999]" aria-hidden />
            </div>
          </div>
        </div>
      </div>

      {/* Both open the packages, like the app's card. */}
      <div className="mt-2 border-b border-dashed border-app-primary-400" aria-hidden />
      <div className="flex gap-2 pt-2">
        <Action href={bookHref} primary label={`Schedule session with ${name}`}>
          <EventsIcon className="h-6 w-6" />
          Schedule
        </Action>
        {freeChatHref ? (
          <Action href={freeChatHref} label={`Free chat with ${name}`}>
            <ChatIcon className="h-6 w-6" />
            Free chat
          </Action>
        ) : (
          <Action href={bookHref} label={`Connect with ${name}`}>
            <CallIcon className="h-6 w-6" />
            Connect Now
          </Action>
        )}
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

/** One info line: a 16 px icon, 8 px, the text; 4 px under it. */
function Row({
  icon: Icon,
  className,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={clsx('mb-1 flex min-w-0 items-center gap-2', className)}>
      <Icon className="h-4 w-4 shrink-0 text-app-primary-800" />
      {children}
    </div>
  );
}

/** The app's small Button: 8 px above and below a 24 px icon, its label in Raleway medium 16/22. */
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
    // Below 350 px wide screens "Connect Now" no longer fits at 16 px: a size down there.
    'flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[25px] border-[1.5px] py-2 font-raleway text-[16px] font-medium leading-[22px] active:opacity-70 max-[349px]:gap-1 max-[349px]:text-[14px]',
    primary
      ? 'border-app-primary-800 bg-app-primary-800 text-app-secondary'
      : 'border-app-primary-800 text-app-primary-800',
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
