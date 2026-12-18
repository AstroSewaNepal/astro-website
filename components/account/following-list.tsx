'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, UserMinus } from 'lucide-react';

import { AstrologerAppCard } from '@/components/astrologers/astrologer-app-card';
import { AstrologerGridCard } from '@/components/astrologers/astrologer-grid-card';
import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useFreeChatLink } from '@/hooks/use-free-chat';
import { nextPage, PAGE_LIMIT, profilePath } from '@/lib/astrologers/list';
import { packagesPath } from '@/lib/booking/packages';
import { EmptyState } from '@/components/shared/empty-state';
import { useHeaderSearch } from '@/lib/header-search';

/** GET /follow/following items. */
type Followed = {
  followeeId: string;
  followeeName?: string | null;
  profilePicture?: string | null;
  languages?: string[] | null;
  specialist?: string[] | null;
  services?: string[] | null;
  yearsOfExperience?: number | null;
  rating?: number | null;
};

const FOLLOWING_KEY = ['follow', 'following'] as const;

/** My Following (Figma Home/My-following, the app's FollowedAstrologersScreen). */
export function FollowingList() {
  const backend = useBackendClient();
  const [search, setSearch] = useState('');
  useHeaderSearch(search, setSearch, 'Search by name');

  const list = useInfiniteQuery({
    queryKey: FOLLOWING_KEY,
    queryFn: async ({ pageParam }) => {
      const res = await backend.request<Followed[]>(
        'GET',
        `/follow/following?page=${pageParam}&limit=${PAGE_LIMIT}&followeeType=ASTROLOGER`,
      );
      return { items: Array.isArray(res.data) ? res.data : [], pagination: res.pagination };
    },
    initialPageParam: 1,
    getNextPageParam: last => nextPage(last.pagination, last.items.length),
  });

  const all = useMemo(() => (list.data?.pages ?? []).flatMap(p => p.items), [list.data]);
  // Like the app, the search filters the loaded list by name.
  const shown = search.trim()
    ? all.filter(a => (a.followeeName ?? '').toLowerCase().includes(search.trim().toLowerCase()))
    : all;

  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const node = end.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: '300px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="w-full">
      <h1 className="mb-5 text-center text-[28px] font-normal text-primary lg:text-left lg:text-[34px]">
        My Following
      </h1>

      {list.isPending ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : list.isError ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load the astrologers you follow.</p>
          <button
            type="button"
            onClick={() => list.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : !all.length ? (
        // The app's wording (FollowedAstrologersScreen).
        <EmptyState
          title="No Followed Astrologers"
          description="You haven't followed any astrologers yet."
        >
          <Link
            href="/astrologers"
            className="rounded-full bg-primary px-6 py-2.5 font-app text-[16px] text-white"
          >
            Find astrologers
          </Link>
        </EmptyState>
      ) : (
        <>
          {/* Phones: the header's magnifier searches this list; the box shows from desktop up. */}
          <label className="relative mb-5 block max-lg:hidden">
            <span className="sr-only">Search by name</span>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-app-primary-900"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name"
              className="h-[48px] w-full rounded-full border border-app-primary-800 bg-transparent pl-12 pr-5 font-app text-[16px] text-app-primary-900 outline-none"
            />
          </label>
          {shown.length ? (
            // Phones: the app's card, one per row. Tablet and desktop: Astro Connect's grid card look.
            <ul className="grid gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
              {shown.map(a => (
                <FollowedCard key={a.followeeId} astrologer={a} />
              ))}
            </ul>
          ) : (
            <p className="py-10 text-center font-app text-[16px] text-app-neutral-600">
              No one you follow matches &ldquo;{search.trim()}&rdquo;.
            </p>
          )}
          <div ref={end} aria-hidden />
          {isFetchingNextPage ? (
            <div className="flex justify-center py-6" role="status" aria-label="Loading more">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : hasNextPage ? (
            <div className="flex justify-center py-6">
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                className="rounded-full bg-primary px-6 py-2.5 font-app text-[16px] text-white"
              >
                Show more
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/**
 * One followed astrologer, drawn exactly as on the Astrologers list (boss, 2026-12-18): the phone card and the grid
 * card, filled from the astrologer's profile (the following list itself has no price, tier or online status; it is
 * the profile page's own request, so it is shared with it). Unfollow is in the card's ⋮ menu.
 */
function FollowedCard({ astrologer: a }: { astrologer: Followed }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const { countryCode, isResolved } = useBuyerCountry();
  const freeChatLink = useFreeChatLink();
  const profile = useQuery({
    queryKey: ['astrologers', 'profile', a.followeeId, countryCode],
    queryFn: () =>
      backend.get<Astrologer>(
        `/astrologer-details/user/${encodeURIComponent(a.followeeId)}${countryCode ? `?countryCode=${countryCode}` : ''}`,
      ),
    enabled: isResolved,
    staleTime: 5 * 60 * 1000,
  });
  const unfollow = useMutation({
    mutationFn: () =>
      backend.delete('/follow', { followeeId: a.followeeId, followeeType: 'ASTROLOGER' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FOLLOWING_KEY });
      void queryClient.invalidateQueries({ queryKey: ['follow', 'status', a.followeeId] });
    },
  });

  // Until the profile arrives (or if it can't be read), the card shows what the following list has.
  const astrologer: Astrologer =
    // The profile has no averageRating at the top (its page reads the reviews); the following list has it.
    (profile.data && {
      ...profile.data,
      averageRating: profile.data.averageRating || a.rating || 0,
    }) ??
    ({
      _id: a.followeeId,
      averageRating: a.rating ?? 0,
      yearsOfExperience: a.yearsOfExperience ?? null,
      language: a.languages ?? [],
      tags: [
        ...(a.languages ?? []).map(name => ({ name, type: 'language' })),
        ...(a.specialist?.length ? a.specialist : (a.services ?? [])).map(name => ({
          name,
          type: 'skill',
        })),
      ],
      user: {
        _id: a.followeeId,
        fullName: a.followeeName ?? 'Astrologer',
        profilePicture: a.profilePicture ? { url: a.profilePicture } : null,
      },
    } as Astrologer);
  const href = profilePath(a.followeeId);
  const bookHref = packagesPath(a.followeeId);
  const menuExtra = {
    label: unfollow.isPending ? 'Unfollowing...' : 'Unfollow',
    icon: UserMinus,
    onSelect: () => unfollow.mutate(),
  };

  return (
    <li className="min-w-0">
      <div className="md:hidden">
        <AstrologerAppCard
          astrologer={astrologer}
          href={href}
          bookHref={bookHref}
          freeChatHref={freeChatLink(astrologer)}
          menuExtra={menuExtra}
        />
      </div>
      <div className="hidden h-full md:block">
        <AstrologerGridCard
          astrologer={astrologer}
          href={href}
          bookHref={bookHref}
          freeChatHref={freeChatLink(astrologer)}
          menuExtra={menuExtra}
        />
      </div>
      {unfollow.isError ? (
        <p role="alert" className="mt-1 font-app text-sm text-red-700">
          Could not unfollow. Please try again.
        </p>
      ) : null}
    </li>
  );
}
