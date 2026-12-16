'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Award, GraduationCap, Languages, Loader2, Phone, Search, Star } from 'lucide-react';

import { Stars } from '@/components/astrologers/profile/stars';
import { useBackendClient } from '@/hooks/use-backend-client';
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
            <ul className="grid gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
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

function FollowedCard({ astrologer: a }: { astrologer: Followed }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const name = a.followeeName?.trim() || 'Astrologer';
  const href = profilePath(a.followeeId);
  const unfollow = useMutation({
    mutationFn: () =>
      backend.delete('/follow', { followeeId: a.followeeId, followeeType: 'ASTROLOGER' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FOLLOWING_KEY });
      void queryClient.invalidateQueries({ queryKey: ['follow', 'status', a.followeeId] });
    },
  });
  // The app shows `specialist`; most accounts only fill `services`, so fall back to those.
  const skills = a.specialist?.length ? a.specialist : (a.services ?? []);
  const rows = [
    { key: 'languages', icon: Languages, text: a.languages?.join(', ') },
    { key: 'skills', icon: Award, text: skills.join(', ') },
    {
      key: 'experience',
      icon: GraduationCap,
      text: a.yearsOfExperience != null ? `${a.yearsOfExperience} years` : '',
    },
  ].filter(r => r.text);

  const photo = a.profilePicture ? (
    // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
    <img src={a.profilePicture} alt="" className="h-full w-full object-cover" />
  ) : (
    name.charAt(0).toUpperCase()
  );
  const unfollowError = unfollow.isError ? (
    <p role="alert" className="mt-1 font-app text-sm text-red-700">
      Could not unfollow. Please try again.
    </p>
  ) : null;

  return (
    <li className="min-w-0">
      {/* Tablet and desktop: the AstrologerGridCard look (components/astrologers/astrologer-grid-card.tsx). */}
      <article className="hidden h-full flex-col rounded-[22px] border border-app-primary-100 bg-app-secondary p-5 shadow-[0_10px_26px_-20px_rgba(92,56,23,0.6)] transition duration-200 hover:-translate-y-0.5 hover:border-app-primary-200 hover:shadow-[0_18px_36px_-22px_rgba(92,56,23,0.7)] md:flex">
        <Link href={href} className="flex items-start gap-4">
          <span className="flex h-[84px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-primary-100 font-app text-2xl font-semibold text-primary ring-2 ring-app-neutral-300">
            {photo}
          </span>
          <span className="min-w-0 flex-1 pt-1 font-app">
            <span className="block truncate text-[17px] font-bold text-app-primary-800">
              {name}
            </span>
            <span className="mt-1 flex items-center gap-2 text-[13px] text-app-primary-700">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Star
                  className="h-3.5 w-3.5 fill-app-primary-800 text-app-primary-800"
                  aria-hidden
                />
                {a.rating ? a.rating.toFixed(1) : 'New'}
              </span>
              {a.yearsOfExperience ? (
                <>
                  <span aria-hidden className="text-app-primary-200">
                    •
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 text-primary" aria-hidden />
                    {a.yearsOfExperience} yrs
                  </span>
                </>
              ) : null}
            </span>
            {a.languages?.length ? (
              <span className="mt-1.5 flex min-w-0 items-center gap-1 text-[13px] text-app-primary-600">
                <Languages className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                <span className="truncate">{a.languages.join(', ')}</span>
              </span>
            ) : null}
            {skills.length ? (
              <span className="mt-1 flex min-w-0 items-center gap-1 text-[13px] text-app-primary-600">
                <Award className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                <span className="truncate">{skills.join(', ')}</span>
              </span>
            ) : null}
          </span>
        </Link>
        <div className="mt-auto pt-4">
          <div className="flex gap-2 border-t border-dashed border-app-primary-100 pt-3">
            <button
              type="button"
              onClick={() => unfollow.mutate()}
              disabled={unfollow.isPending}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-primary/50 font-app text-[14px] font-semibold text-primary transition-colors hover:bg-primary/[0.06] disabled:opacity-60"
            >
              {unfollow.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Unfollow
            </button>
            <Link
              href={packagesPath(a.followeeId)}
              aria-label={`Connect with ${name}`}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-primary font-app text-[14px] font-semibold text-white transition-colors hover:bg-app-primary-900"
            >
              <Phone className="h-4 w-4" aria-hidden />
              Connect Now
            </Link>
          </div>
          {unfollowError}
        </div>
      </article>

      {/* Phones: the app's FollowedAstrologers card. */}
      <div className="relative flex gap-4 rounded-[16px] border border-app-primary-400 bg-app-secondary p-4 md:hidden">
        <Link href={href} className="shrink-0" aria-label={`View ${name}'s profile`}>
          <span className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full bg-app-primary-100 font-app text-2xl font-semibold text-primary">
            {photo}
          </span>
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={href}
            className="mr-20 block overflow-x-auto whitespace-nowrap font-app text-[17px] font-semibold text-primary [scrollbar-width:none] hover:underline [&::-webkit-scrollbar]:hidden"
          >
            {name}
          </Link>
          <ul className="mt-1 space-y-0.5">
            {rows.map(r => (
              <li
                key={r.key}
                className="flex min-w-0 items-center gap-2 font-app text-[14px] text-app-neutral-600"
              >
                <r.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                {/* Long lists slide sideways, like the app card (astrologer-app-card.tsx). */}
                <span className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {r.text}
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => unfollow.mutate()}
            disabled={unfollow.isPending}
            className="mt-2.5 flex h-[34px] items-center gap-2 rounded-full border border-app-primary-400 px-4 font-app text-[14px] text-primary disabled:opacity-60"
          >
            {unfollow.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : null}
            Unfollow
          </button>
          {unfollowError}
        </div>
        {a.rating ? <Stars rating={a.rating} size={14} className="absolute right-4 top-4" /> : null}
      </div>
    </li>
  );
}
