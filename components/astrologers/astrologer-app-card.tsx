import Link from 'next/link';
import {
  Award,
  CalendarDays,
  GraduationCap,
  Languages,
  MessageCircle,
  Phone,
  Trophy,
} from 'lucide-react';
import clsx from 'clsx';

import { Stars } from '@/components/astrologers/profile/stars';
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

const slideRow =
  'min-w-0 flex-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/**
 * The app's AstrologerNewCard (Astro Connect list on phones): photo + stars on the left; name, languages, skills and
 * expertise (one line each, sliding sideways), experience and the cheapest price on the right; Schedule / Connect Now.
 * Connect Now reads Free chat while the client's free chat is open with this astrologer (hooks/use-free-chat).
 */
export function AstrologerAppCard({
  astrologer,
  href,
  bookHref = href,
  freeChatHref,
}: {
  astrologer: Astrologer;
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
    <article className="rounded-[20px] border border-app-primary-100 bg-app-secondary p-3">
      <div className="flex gap-3">
        <MaybeLink href={href} className="flex shrink-0 flex-col items-center gap-3">
          <span className="relative block h-[80px] w-[80px]">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-app-primary-100 font-app text-2xl font-semibold text-primary">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
                <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </span>
            {isAstrologerOnline(astrologer.status) ? (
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
          <Stars rating={astrologer.averageRating ?? 0} size={12} />
        </MaybeLink>

        <div className="min-w-0 flex-1 space-y-1 font-app text-[14px] font-semibold text-app-neutral-700">
          <MaybeLink href={href} className="flex min-w-0 items-center gap-1">
            {astrologer.isAstrologerActive ? <VerifiedBadge size={13} /> : null}
            <span className={`${slideRow} text-[16px] text-app-primary-800`}>{name}</span>
          </MaybeLink>
          <Row icon={Languages}>
            <span className="min-w-0 flex-1 truncate">
              {getDisplayLanguages(astrologer.tags, astrologer.language)}
            </span>
          </Row>
          <Row icon={Award}>
            <span className={slideRow}>{skills.join(', ') || '-'}</span>
          </Row>
          <Row icon={Trophy}>
            <span className={slideRow}>{expertise.join(', ') || '-'}</span>
          </Row>
          <div className="flex items-center justify-between gap-2">
            <Row icon={GraduationCap}>
              <span className="truncate">{years ? `${years} years` : '-'}</span>
            </Row>
            {cheapest ? (
              <span className="shrink-0 rounded-full bg-app-primary-800 px-2.5 py-0.5 text-[14px] text-app-secondary">
                {free
                  ? 'Free'
                  : formatCurrency(
                      cheapest.discountedPrice?.currency ?? cheapest.cost?.currency,
                      cheapest.discountedPrice?.value,
                    )}
                {!free && cheapest.consultationMinutes ? (
                  <span className="text-[10px]"> / {cheapest.consultationMinutes}m</span>
                ) : null}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Both open the packages, like the app's card. */}
      <div className="mt-2 flex gap-2 border-t border-app-primary-100 pt-2">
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

function Row({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Icon className="h-3.5 w-3.5 shrink-0 text-app-primary-800" aria-hidden />
      {children}
    </div>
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
    'flex h-[38px] flex-1 items-center justify-center gap-2 rounded-full font-app text-[14px] font-medium',
    primary ? 'bg-app-primary-800 text-app-secondary' : 'border border-app-primary-800 text-app-primary-800',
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
