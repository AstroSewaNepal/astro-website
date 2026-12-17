'use client';

import { canUseShareSheet } from '@/lib/share';
import { SubpageTitle } from '@/components/account/subpage-back';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CalendarDays,
  GraduationCap,
  Languages,
  Loader2,
  MessageCircle,
  PencilLine,
  Phone,
  Share2,
  Trophy,
  UserRoundX,
} from 'lucide-react';
import clsx from 'clsx';

import { GiftsSection } from '@/components/astrologers/profile/gifts-section';
import { PhotoGallery } from '@/components/astrologers/profile/photo-gallery';
import { RatingsSummary, ReviewsList } from '@/components/astrologers/profile/profile-reviews';
import { VerifiedBadge } from '@/components/astrologers/verified-badge';
import { ModerationMenu, useCanModerate } from '@/components/moderation/moderation-menu';
import { AstrologerImage } from '@/components/images';
import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import {
  formatCurrency,
  getDisplayLanguages,
  getExperienceLabel,
  getLowestPackage,
} from '@/components/pages/landing/talk-to-our-astrologer/utils';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useFreeChatLink } from '@/hooks/use-free-chat';
import {
  averageRating,
  profileShareUrl,
  type RatingReview,
  tagNames,
  tierLabel,
  tierStyle,
} from '@/lib/astrologers/profile';
import { BackendError } from '@/lib/backend/client';
import { packagesPath } from '@/lib/booking/packages';
import { isAstrologerOnline } from '@/lib/astrologers/status';
import { Stars } from '@/components/astrologers/profile/stars';
import { ChipRow } from '@/components/shared/chip-row';
import { TierIcon } from '@/components/astrologers/tier-icon';

// Compact (boss, 2026-12-17): 16 px padding and gaps.
const card = 'rounded-[20px] border border-app-primary-100 bg-app-secondary p-4';

/**
 * The app's AstrologerDetailScreen in the Figma layout (_loose/Astrologers-Profile), for logged-in clients.
 * `own`: the astrologer's own profile (the app's Profile/Astrologer screen): Edit Profile + Share instead of
 * Follow / Report, the price without booking buttons, no gifts.
 */
export function AstrologerProfile({
  astrologerId,
  own = false,
}: {
  astrologerId: string;
  own?: boolean;
}) {
  const backend = useBackendClient();
  const { countryCode, isResolved } = useBuyerCountry();

  const profile = useQuery({
    queryKey: ['astrologers', 'profile', astrologerId, countryCode],
    queryFn: () =>
      backend.get<Astrologer>(
        `/astrologer-details/user/${encodeURIComponent(astrologerId)}${countryCode ? `?countryCode=${countryCode}` : ''}`,
      ),
    // The price follows the buyer's country: wait for it so it isn't shown in NPR first.
    enabled: isResolved,
    retry: (count, error) => !(error instanceof BackendError && error.status === 404) && count < 2,
  });
  const reviews = useQuery({
    queryKey: ['astrologers', 'reviews', astrologerId],
    queryFn: () =>
      backend.get<RatingReview[]>(
        `/ratings/astrologer/${encodeURIComponent(astrologerId)}/review-ratings?limit=1000`,
      ),
  });

  if (profile.error instanceof BackendError && profile.error.status === 404) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <UserRoundX className="h-16 w-16 text-primary" aria-hidden />
        <h1 className="font-app text-[22px] font-semibold text-app-primary-900">
          This user is no longer available
        </h1>
        <p className="font-app text-[16px] text-app-neutral-600">
          The astrologer profile you&apos;re looking for has been removed.
        </p>
      </div>
    );
  }
  if (profile.isError) {
    return (
      <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
        <p>We could not load this profile.</p>
        <button
          type="button"
          onClick={() => profile.refetch()}
          className="mt-2 text-primary underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!profile.data) {
    return (
      <div className="flex justify-center py-20" role="status" aria-label="Loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const astrologer = profile.data;
  const reviewList = Array.isArray(reviews.data) ? reviews.data : [];
  const name = astrologer.user?.fullName?.trim() || 'Astrologer';

  // Desktop (Figma): main column + a right column with the price and the ratings. Phones: one column in that order.
  return (
    <>
      <SubpageTitle title="Astrologer Profile" />
      <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="lg:col-start-1 lg:row-start-1">
          <HeaderCard
            astrologer={astrologer}
            astrologerId={astrologerId}
            name={name}
            own={own}
            // The profile API has no overall rating: average the reviews this page loads anyway.
            rating={reviews.isPending ? null : averageRating(reviewList)}
          />
        </div>
        <div className="lg:col-start-2 lg:row-start-1">
          <PriceCard astrologer={astrologer} astrologerId={astrologerId} own={own} />
        </div>
        <div className="lg:col-start-1 lg:row-start-2">
          <About bio={astrologer.bio} />
        </div>
        {/* The app's order: about, gifts, photos. `empty:hidden` drops the gap when there are no gifts. */}
        <div className="min-w-0 empty:hidden lg:col-start-1 lg:row-start-3">
          {own ? null : (
            <GiftsSection
              astrologerId={astrologerId}
              astrologerName={name}
              countryCode={countryCode}
            />
          )}
        </div>
        {astrologer.media?.length ? (
          <div className="min-w-0 lg:col-start-1 lg:row-start-4">
            <PhotoGallery photos={astrologer.media} name={name} />
          </div>
        ) : null}
        <div className="lg:col-start-2 lg:row-span-4 lg:row-start-2">
          <RatingsSummary reviews={reviewList} />
        </div>
        <div className="lg:col-start-1 lg:row-start-5">
          {reviews.isPending ? null : <ReviewsList reviews={reviewList} />}
        </div>
      </div>
    </>
  );
}

function HeaderCard({
  astrologer,
  astrologerId,
  name,
  own,
  rating,
}: {
  astrologer: Astrologer;
  astrologerId: string;
  name: string;
  own: boolean;
  rating: number | null;
}) {
  const router = useRouter();
  // The ⋮ menu adds a third button to the top-right group: keep the name clear of it.
  const withMenu = useCanModerate(astrologerId) && !own;
  const photo =
    astrologer.user?.profilePicture?.url || astrologer.user?.profilePicture?.thumbnail?.url;
  const tier = tierLabel(astrologer.tier?.name);
  const badge = tierStyle(astrologer.tier?.name);
  const online = isAstrologerOnline(astrologer.status);
  const rows = [
    {
      key: 'languages',
      icon: Languages,
      text: getDisplayLanguages(astrologer.tags, astrologer.language),
      slide: true,
    },
    {
      key: 'skills',
      icon: Award,
      text: tagNames(astrologer.tags, 'skill').join(', ') || '-',
      slide: true,
    },
    {
      key: 'expertise',
      icon: Trophy,
      text: tagNames(astrologer.tags, 'expertise').join(', ') || '-',
      slide: true,
    },
    {
      key: 'experience',
      icon: GraduationCap,
      text: getExperienceLabel(astrologer.yearsOfExperience),
    },
  ];

  return (
    // Buttons beside the name only when the card itself is wide enough (it narrows next to the desktop sidebar).
    <section className={clsx(card, 'relative @container')}>
      {/* The app's card: photo on the left, the details beside it (also on phones). */}
      <div className="flex items-start gap-4">
        {/* Like the app: the tier badge sits on the photo's lower edge with the stars under it. */}
        <div className="flex shrink-0 flex-col items-center gap-3">
          <div className="relative">
            <div className="relative h-[88px] w-[88px] overflow-hidden rounded-full ring-2 ring-app-neutral-300 sm:h-[120px] sm:w-[120px]">
              <Image
                src={photo || AstrologerImage}
                alt={name}
                fill
                sizes="(max-width: 640px) 88px, 120px"
                className="object-cover"
                unoptimized={Boolean(photo)}
                priority
              />
            </div>
            <span
              className={clsx(
                'absolute right-1 top-1 h-4 w-4 rounded-full border-2 border-app-secondary sm:right-2 sm:top-2',
                online ? 'bg-app-green' : 'bg-app-neutral-400',
              )}
              aria-label={online ? 'Online' : 'Offline'}
            />
            {tier ? (
              <span
                className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full px-3 py-0.5 font-app text-xs font-semibold"
                style={{ backgroundColor: badge.bg, color: badge.text }}
              >
                <TierIcon name={astrologer.tier?.name} className="h-3.5 w-3.5 shrink-0" />
                {tier}
              </span>
            ) : null}
          </div>
          {rating === null ? null : <Stars rating={rating} size={16} />}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={clsx(
              'flex items-center gap-2',
              withMenu ? '@min-[520px]:pr-[225px]' : '@min-[520px]:pr-[170px]',
            )}
          >
            <h1 className="min-w-0 overflow-x-auto whitespace-nowrap font-app text-[20px] font-semibold leading-tight text-app-primary-900 [scrollbar-width:none] sm:text-[24px] sm:@max-[400px]:text-[20px] lg:overflow-visible lg:whitespace-normal [&::-webkit-scrollbar]:hidden">
              {name}
            </h1>
            {astrologer.isAstrologerActive ? <VerifiedBadge size={20} /> : null}
          </div>
          <ul className="mt-2 space-y-1.5">
            {rows.map(row => (
              <li
                key={row.key}
                className="flex min-w-0 items-center gap-2 font-app text-[14px] text-app-primary-900 sm:text-[15px]"
              >
                <row.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                {row.slide ? (
                  // Like the app: one line that slides sideways, desktop too, with a fade and small arrows where
                  // there's more (boss, 2026-12-17).
                  <ChipRow
                    contained
                    small
                    className="min-w-0 flex-1"
                    rowClassName="whitespace-nowrap"
                  >
                    {row.text}
                  </ChipRow>
                ) : (
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap">{row.text}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Phones: under a dotted line, close to the stars (boss, 2026-12-17); wide cards: beside the name. 4 px above
          the line: the last detail row's line height already leaves ~4 px under its text, so both sides read 8 px. */}
      <div className="mt-1 flex gap-3 border-t border-dashed border-app-primary-800/25 pt-2 @min-[520px]:absolute @min-[520px]:right-4 @min-[520px]:top-4 @min-[520px]:mt-0 @min-[520px]:border-0 @min-[520px]:pt-0">
        {own ? (
          <>
            <Link
              href="/astrologer/profile/edit"
              className="flex h-[42px] flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 font-app text-[16px] text-white @min-[520px]:flex-none"
            >
              <PencilLine className="h-4 w-4" aria-hidden />
              Edit Profile
            </Link>
            <ShareButton astrologerId={astrologerId} name={name} />
          </>
        ) : (
          <>
            <FollowButton astrologerId={astrologerId} />
            <ShareButton astrologerId={astrologerId} name={name} />
            {/* The app's header ⋮: Report / Block (logged in, not on your own profile). */}
            <ModerationMenu
              report={{
                title: 'Report astrologer',
                target: {
                  targetType: 'ASTROLOGER',
                  targetId: astrologerId,
                  reportedUserId: astrologerId,
                },
              }}
              block={{ userId: astrologerId, name, onBlocked: () => router.push('/astrologers') }}
              label="More options"
              triggerClassName="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-app-primary-400 text-primary"
            />
          </>
        )}
      </div>
    </section>
  );
}

function FollowButton({ astrologerId }: { astrologerId: string }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const statusKey = ['follow', 'status', astrologerId];
  const status = useQuery({
    queryKey: statusKey,
    queryFn: () =>
      backend.get<{ isFollowing?: boolean }>(
        `/follow/status/${encodeURIComponent(astrologerId)}?followeeType=ASTROLOGER`,
      ),
  });
  const following = Boolean(status.data?.isFollowing);
  const body = { followeeId: astrologerId, followeeType: 'ASTROLOGER' };
  const toggle = useMutation({
    mutationFn: () => (following ? backend.delete('/follow', body) : backend.post('/follow', body)),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: statusKey });
      void queryClient.invalidateQueries({ queryKey: ['follow', 'following'] });
    },
  });

  return (
    <button
      type="button"
      onClick={() => toggle.mutate()}
      disabled={status.isPending || toggle.isPending}
      aria-pressed={following}
      className={clsx(
        'flex h-[42px] flex-1 items-center justify-center gap-2 rounded-full px-6 font-app text-[16px] disabled:opacity-60 @min-[520px]:flex-none',
        following ? 'border border-app-primary-400 text-primary' : 'bg-primary text-white',
      )}
    >
      {toggle.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {following ? 'Unfollow' : 'Follow'}
    </button>
  );
}

function ShareButton({ astrologerId, name }: { astrologerId: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = profileShareUrl(window.location.origin, astrologerId);
    const text = 'Check out this astrologer profile on AstroSewa!';
    if (canUseShareSheet()) {
      try {
        await navigator.share({ title: name, text, url });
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
      onClick={() => void share()}
      aria-label={copied ? 'Link copied' : 'Share profile'}
      className="relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-app-primary-400 text-primary"
    >
      <Share2 className="h-5 w-5" aria-hidden />
      {copied ? (
        <span
          role="status"
          className="absolute -bottom-8 right-0 whitespace-nowrap rounded-md bg-app-primary-900 px-2 py-1 font-app text-xs text-white"
        >
          Link copied
        </span>
      ) : null}
    </button>
  );
}

/** Cheapest package, as the app's card; Schedule / Connect Now open the packages (not on your own profile). */
function PriceCard({
  astrologer,
  astrologerId,
  own,
}: {
  astrologer: Astrologer;
  astrologerId: string;
  own: boolean;
}) {
  const cheapest = getLowestPackage(astrologer.packages);
  const free = cheapest?.discountedPrice?.value === 0;
  const discounted = (cheapest?.discountPercent ?? 0) > 0 && !free;
  const freeChatHref = useFreeChatLink()(astrologer);
  return (
    <section className={clsx(card, 'text-center')}>
      {own ? (
        <p className="mb-1 font-app text-[14px] font-semibold text-app-neutral-600">
          Your starting price
        </p>
      ) : null}
      {cheapest ? (
        <p className="font-app text-app-primary-900">
          {discounted ? (
            <span className="mr-2 text-[16px] text-app-neutral-500 line-through">
              {formatCurrency(cheapest.cost?.currency, cheapest.cost?.value)}
            </span>
          ) : null}
          <span className="text-[26px] font-bold text-primary">
            {free
              ? 'Free'
              : formatCurrency(
                  cheapest.discountedPrice?.currency ?? cheapest.cost?.currency,
                  cheapest.discountedPrice?.value,
                )}
          </span>
          {!free && cheapest.consultationMinutes ? (
            <span className="text-[16px] font-semibold text-primary">
              {' '}
              / {cheapest.consultationMinutes} min
            </span>
          ) : null}
        </p>
      ) : (
        <p className="font-app text-[16px] text-app-neutral-600">No packages yet</p>
      )}
      {/* Both open the packages, like the app's card (Connect Now has no instant call of its own). Connect Now reads
          Free chat while the client's free chat is open with this astrologer. */}
      {own ? null : (
        <div className="mt-3 flex gap-3">
          <Link
            href={packagesPath(astrologerId)}
            className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-app-primary-800 font-app text-[16px] text-white"
          >
            <CalendarDays className="h-5 w-5" aria-hidden />
            Schedule
          </Link>
          {freeChatHref ? (
            <Link
              href={freeChatHref}
              className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full border border-app-primary-800 font-app text-[16px] text-app-primary-800"
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              Free chat
            </Link>
          ) : (
            <Link
              href={packagesPath(astrologerId)}
              className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full border border-app-primary-800 font-app text-[16px] text-app-primary-800"
            >
              <Phone className="h-5 w-5" aria-hidden />
              Connect Now
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function About({ bio }: { bio?: string | null }) {
  const [open, setOpen] = useState(false);
  const text = bio?.trim() || '-';
  const long = text.length > 280;
  return (
    <section className={card}>
      <h2 className="font-app text-[18px] font-semibold text-app-primary-900">About me</h2>
      <p
        className={clsx(
          'mt-2 whitespace-pre-line break-words font-app text-[16px] leading-relaxed text-app-neutral-700',
          long && !open && 'line-clamp-4',
        )}
      >
        {text}
      </p>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          className="mt-1 font-app text-[15px] text-primary underline"
        >
          {open ? 'Show less' : 'Read more'}
        </button>
      ) : null}
    </section>
  );
}
