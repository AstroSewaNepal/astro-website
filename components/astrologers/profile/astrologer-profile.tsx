'use client';

import { canUseShareSheet } from '@/lib/share';
import { SubpageTitle } from '@/components/account/subpage-back';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { Loader2, PencilLine, UserRoundX } from 'lucide-react';
import clsx from 'clsx';

import {
  CallIcon,
  ChatIcon,
  EventsIcon,
  GraduationCapIcon,
  LanguageLineIcon,
  ShareIcon,
  SpecialistServiceIcon,
  TrophyOutlineIcon,
} from '@/components/astrologers/app-card-icons';
import { GiftsSection } from '@/components/astrologers/profile/gifts-section';
import { PhotoGallery } from '@/components/astrologers/profile/photo-gallery';
import { RatingsSummary, ReviewsList } from '@/components/astrologers/profile/profile-reviews';
import {
  circleButton,
  pillButton,
  pillButtonPrimary,
  pillButtonSecondary,
  profileCard as card,
  sectionTitle,
} from '@/components/astrologers/profile/styles';
import { RatingStars } from '@/components/astrologers/rating-stars';
import { VerifiedBadge } from '@/components/astrologers/verified-badge';
import { ModerationMenu, useCanModerate } from '@/components/moderation/moderation-menu';
import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import {
  formatCurrency,
  getDisplayLanguages,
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
import { signInAgainPath } from '@/lib/auth/account';
import { BackendError } from '@/lib/backend/client';
import { packagesPath } from '@/lib/booking/packages';
import { profilePath } from '@/lib/astrologers/list';
import { isAstrologerOnline } from '@/lib/astrologers/status';
import { ChipRow } from '@/components/shared/chip-row';
import { TierIcon } from '@/components/astrologers/tier-icon';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';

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
 * The app's AstrologerDetailScreen in the Figma layout (_loose/Astrologers-Profile), for clients and guests.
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
    return <DesignError onRetry={() => void profile.refetch()} />;
  }
  if (!profile.data) {
    return <DesignLoading />;
  }

  const astrologer = profile.data;
  const reviewList = Array.isArray(reviews.data) ? reviews.data : [];
  const name = astrologer.user?.fullName?.trim() || 'Astrologer';

  // Desktop (Figma): main column + a right column with the price and the ratings. Phones: one column in that order.
  return (
    <>
      {/* The app's title for this screen. */}
      <SubpageTitle title="Astro Profile" />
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
  const years = astrologer.yearsOfExperience;
  const rows = [
    {
      key: 'languages',
      icon: LanguageLineIcon,
      text: getDisplayLanguages(astrologer.tags, astrologer.language),
      slide: true,
    },
    {
      key: 'skills',
      icon: SpecialistServiceIcon,
      text: tagNames(astrologer.tags, 'skill').join(', ') || '-',
      slide: true,
    },
    {
      key: 'expertise',
      icon: TrophyOutlineIcon,
      text: tagNames(astrologer.tags, 'expertise').join(', ') || '-',
      slide: true,
    },
    {
      key: 'experience',
      icon: GraduationCapIcon,
      // The app's wording ("90 years exp").
      text: years ? `${years} years exp` : '-',
    },
  ];

  return (
    // The web's own layout (boss, 2026-12-18: undecided between this and the app's), drawn with the app's card
    // values: 80 px photo, 16/22 name, 14/20 semibold rows 4 px apart, dashed primary400 line, 8 px padding.
    // Buttons beside the name only when the card itself is wide enough (it narrows next to the desktop sidebar).
    <section className={clsx(card, 'relative @container')}>
      {/* The app's card: photo on the left, the details beside it (also on phones). */}
      <div className="flex items-start gap-2 sm:gap-4">
        {/* Like the app: the tier badge sits on the photo's lower edge with the stars 16 px under the photo. */}
        <div className="flex shrink-0 flex-col items-center gap-4">
          <div className="relative flex h-[80px] w-[80px] items-center justify-center rounded-full bg-app-neutral-300 font-app text-[24px] font-bold leading-8 text-app-neutral-800 sm:h-[120px] sm:w-[120px]">
            {photo ? (
              <Image
                src={photo}
                alt={name}
                fill
                sizes="(max-width: 640px) 80px, 120px"
                className="rounded-full object-cover"
                unoptimized
                priority
              />
            ) : (
              initials(name)
            )}
            {/* Only while online, as in the app: top right, a fifth of the photo, white ring. */}
            {online ? (
              <span
                className="absolute right-0.5 top-0.5 z-[1] h-4 w-4 rounded-full border-[3px] border-white bg-app-green sm:h-6 sm:w-6"
                aria-label="Online"
              />
            ) : null}
            {tier ? (
              <span
                className="absolute left-1/2 top-[68px] z-[1] flex h-6 -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-[20px] px-2.5 font-app text-[9px] font-semibold leading-3 sm:top-[108px]"
                style={{ backgroundColor: badge.bg, color: badge.text }}
              >
                <TierIcon name={astrologer.tier?.name} className="h-4 w-4 shrink-0" />
                {tier}
              </span>
            ) : null}
          </div>
          {rating === null ? null : <RatingStars rating={rating} />}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={clsx(
              'flex items-center gap-1',
              withMenu ? '@min-[520px]:pr-[225px]' : '@min-[520px]:pr-[170px]',
            )}
          >
            {/* Before the name, as in the app. */}
            {astrologer.isAstrologerActive ? (
              <VerifiedBadge size={13} className="sm:h-5 sm:w-5" />
            ) : null}
            <h1 className="min-w-0 overflow-x-auto whitespace-nowrap font-app text-[16px] font-semibold leading-[22px] text-app-primary-800 [scrollbar-width:none] sm:text-[24px] sm:leading-tight sm:@max-[400px]:text-[20px] lg:overflow-visible lg:whitespace-normal [&::-webkit-scrollbar]:hidden">
              {name}
            </h1>
          </div>
          <ul className="mt-1">
            {rows.map(row => (
              <li
                key={row.key}
                className="mb-1 flex min-w-0 items-center gap-2 font-app text-[14px] font-semibold leading-5 text-app-neutral-800 last:mb-0 sm:text-[15px]"
              >
                <row.icon className="h-4 w-4 shrink-0 text-app-primary-800" />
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

      {/* Phones: under the app's dashed line, 8 px either side (boss, 2026-12-17: close to the stars); wide cards:
          beside the name. */}
      <div className="mt-2 flex gap-2 border-t border-dashed border-app-primary-400 pt-2 @min-[520px]:absolute @min-[520px]:right-4 @min-[520px]:top-4 @min-[520px]:mt-0 @min-[520px]:border-0 @min-[520px]:pt-0">
        {own ? (
          <>
            <Link
              href="/astrologer/profile/edit"
              className={clsx(pillButton, pillButtonPrimary, 'flex-1 px-6 @min-[520px]:flex-none')}
            >
              <PencilLine className="h-5 w-5" aria-hidden />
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
              triggerClassName={circleButton}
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
  const router = useRouter();
  const { status: session } = useSession();
  const isGuest = session === 'unauthenticated';
  const statusKey = ['follow', 'status', astrologerId];
  const status = useQuery({
    queryKey: statusKey,
    queryFn: () =>
      backend.get<{ isFollowing?: boolean }>(
        `/follow/status/${encodeURIComponent(astrologerId)}?followeeType=ASTROLOGER`,
      ),
    enabled: session === 'authenticated',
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
      onClick={() => {
        if (isGuest) router.push(signInAgainPath(profilePath(astrologerId)));
        else toggle.mutate();
      }}
      disabled={!isGuest && (status.isPending || toggle.isPending)}
      aria-pressed={following}
      className={clsx(
        pillButton,
        'flex-1 px-6 disabled:opacity-60 @min-[520px]:flex-none',
        following ? pillButtonSecondary : pillButtonPrimary,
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
      className={clsx(circleButton, 'relative')}
    >
      <ShareIcon className="h-6 w-6" />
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
        <p className="font-app leading-8 text-app-primary-800">
          {discounted ? (
            <span className="mr-2 text-[16px] text-app-neutral-500 line-through">
              {formatCurrency(cheapest.cost?.currency, cheapest.cost?.value)}
            </span>
          ) : null}
          <span className="text-[24px] font-bold text-app-primary-800 lg:text-[26px]">
            {free
              ? 'Free'
              : formatCurrency(
                  cheapest.discountedPrice?.currency ?? cheapest.cost?.currency,
                  cheapest.discountedPrice?.value,
                )}
          </span>
          {!free && cheapest.consultationMinutes ? (
            <span className="text-[14px] font-semibold text-app-primary-800 lg:text-[16px]">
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
      {own ? (
        // Boss, 2026-12-18: the astrologer edits their packages from here, as Edit Profile edits the card above.
        <div className="mt-2 flex justify-center">
          <Link
            href="/astrologer/packages"
            className={clsx(pillButton, pillButtonPrimary, 'w-[min(100%,260px)]')}
          >
            <PencilLine className="h-5 w-5 shrink-0" aria-hidden />
            Manage Packages
          </Link>
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <Link
            href={packagesPath(astrologerId)}
            className={clsx(pillButton, pillButtonPrimary, 'min-w-0 flex-1')}
          >
            <EventsIcon className="h-6 w-6 shrink-0" />
            Schedule
          </Link>
          {freeChatHref ? (
            <Link
              href={freeChatHref}
              className={clsx(pillButton, pillButtonSecondary, 'min-w-0 flex-1')}
            >
              <ChatIcon className="h-6 w-6 shrink-0" />
              Free chat
            </Link>
          ) : (
            <Link
              href={packagesPath(astrologerId)}
              className={clsx(pillButton, pillButtonSecondary, 'min-w-0 flex-1')}
            >
              <CallIcon className="h-6 w-6 shrink-0" />
              Connect Now
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * The app's About me: the title above a cream box (8 px corners, primary400 line, at least 80 px tall) with the bio
 * in 14/20 primary800. Long bios open with Read more instead of the app's drag handle.
 */
function About({ bio }: { bio?: string | null }) {
  const [open, setOpen] = useState(false);
  const text = bio?.trim() || '-';
  const long = text.length > 280;
  return (
    <section>
      <h2 className={sectionTitle}>About me</h2>
      <div className="mt-2 min-h-[80px] rounded-[8px] border border-app-primary-400 bg-app-secondary p-2.5">
        <p
          className={clsx(
            'whitespace-pre-line break-words font-app text-[14px] leading-5 text-app-primary-800',
            long && !open && 'line-clamp-4',
          )}
        >
          {text}
        </p>
        {long ? (
          <button
            type="button"
            onClick={() => setOpen(v => !v)}
            className="mt-1 font-app text-[14px] leading-5 text-app-primary-800 underline"
          >
            {open ? 'Show less' : 'Read more'}
          </button>
        ) : null}
      </div>
    </section>
  );
}
