'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Loader2, Search, X } from 'lucide-react';
import clsx from 'clsx';

import { AstrologerAppCard } from '@/components/astrologers/astrologer-app-card';
import { FilterSheet } from '@/components/astrologers/filter-sheet';
import { AstrologerGridCard } from '@/components/astrologers/astrologer-grid-card';
import { FreeChatBanner } from '@/components/booking/free-chat-banner';
import { ChipRow } from '@/components/shared/chip-row';
import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useFreeChatLink, useFreeChatStatus } from '@/hooks/use-free-chat';
import {
  ALL_TAGS,
  filtersFromSearch,
  type ListFilters,
  listQuery,
  nextPage,
  profilePath,
  searchFromFilters,
} from '@/lib/astrologers/list';
import { packagesPath } from '@/lib/booking/packages';

type Tag = { _id?: string; name?: string };
type Language = { id: string; name: string };
type Gender = { value: string; label: string };

const SEARCH_DELAY_MS = 400;

/** Astro Connect (the app's AstroConnectScreen): open to guests; a card's profile asks them to log in. */
export function AstroConnectList() {
  const backend = useBackendClient();
  const freeChatLink = useFreeChatLink();
  const freeChatStatus = useFreeChatStatus();
  const router = useRouter();
  const pathname = usePathname() ?? '/astrologers';
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => filtersFromSearch(new URLSearchParams(searchParams?.toString())),
    [searchParams],
  );
  const { countryCode, isResolved } = useBuyerCountry();

  const setFilters = (next: Partial<ListFilters>) =>
    router.replace(`${pathname}${searchFromFilters({ ...filters, ...next })}`, { scroll: false });

  // The box updates the URL once typing pauses, like the app's debounce.
  const [searchText, setSearchText] = useState(filters.search);
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) return;
    const timer = setTimeout(() => {
      typed.current = false;
      if (searchText.trim() !== filters.search.trim()) setFilters({ search: searchText });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text starts the timer
  }, [searchText]);

  // Back / Forward change the URL without typing: show its search in the box.
  useEffect(() => {
    if (!typed.current) setSearchText(filters.search);
  }, [filters.search]);

  const tags = useQuery({
    queryKey: ['astrologer-tags', 'expertise'],
    queryFn: () => backend.get<Tag[]>('/astrologer-tags?type=expertise'),
    staleTime: 60 * 60 * 1000,
  });
  const languages = useQuery({
    queryKey: ['languages', 'active'],
    queryFn: () => backend.get<{ languages: Language[] }>('/languages/active'),
    staleTime: 60 * 60 * 1000,
  });
  const genders = useQuery({
    queryKey: ['genders'],
    queryFn: () => backend.get<Gender[]>('/genders'),
    staleTime: Infinity,
  });

  const list = useInfiniteQuery({
    queryKey: ['astrologers', 'list', filters, countryCode],
    queryFn: async ({ pageParam }) => {
      const res = await backend.request<Astrologer[]>(
        'GET',
        listQuery(filters, pageParam, countryCode),
      );
      return { astrologers: Array.isArray(res.data) ? res.data : [], pagination: res.pagination };
    },
    initialPageParam: 1,
    getNextPageParam: last => nextPage(last.pagination, last.astrologers.length),
    placeholderData: keepPreviousData,
    // Wait for the country so prices don't show in NPR first and then switch.
    enabled: isResolved,
  });

  // A page can repeat an astrologer when the order shifts between pages; show each once (the app does the same).
  const astrologers = useMemo(() => {
    const seen = new Set<string>();
    return (list.data?.pages ?? [])
      .flatMap(page => page.astrologers)
      .filter(a => (seen.has(a._id) ? false : (seen.add(a._id), true)));
  }, [list.data]);

  // Infinite scroll: load the next page when the end of the list comes into view.
  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const node = end.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: '400px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const chips = [
    { id: ALL_TAGS, label: 'All' },
    ...(Array.isArray(tags.data) ? tags.data : [])
      .filter((t): t is Required<Tag> => Boolean(t._id && t.name))
      .map(t => ({ id: t._id, label: t.name })),
  ];
  // The "Free chat" chip shows while the client's free chat is available, or while it's on (so it can go off).
  const showFreeChatChip = freeChatStatus.data?.state === 'available' || filters.freeChat;
  const loadingFirstPage = !isResolved || (list.isPending && !list.data);

  return (
    <div className="w-full">
      <h1 className="mb-5 text-[28px] font-normal text-primary lg:text-[34px]">
        Talk to Astrologer
      </h1>

      <div className="flex gap-3">
        <label className="relative flex-1">
          <span className="sr-only">Search astrologers</span>
          <input
            type="search"
            value={searchText}
            onChange={e => {
              typed.current = true;
              setSearchText(e.target.value);
            }}
            placeholder="Search Astrologers"
            className="h-[48px] w-full rounded-full border border-app-primary-400 bg-transparent pl-5 pr-11 font-app text-[16px] text-app-primary-900 outline-none focus:border-primary"
          />
          {searchText ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchText('');
                setFilters({ search: '' });
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <Search
              className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary"
              aria-hidden
            />
          )}
        </label>
        <FilterSheet
          filters={filters}
          languages={(languages.data?.languages ?? []).map(l => ({ value: l.name, label: l.name }))}
          genders={Array.isArray(genders.data) ? genders.data : []}
          onApply={setFilters}
        />
      </div>

      <ChipRow>
        {showFreeChatChip ? (
          <button
            type="button"
            aria-pressed={filters.freeChat}
            onClick={() => setFilters({ freeChat: !filters.freeChat })}
            className={clsx(
              'shrink-0 rounded-full border px-4 py-1.5 font-app text-[15px] transition-colors',
              filters.freeChat
                ? 'border-primary bg-primary text-white'
                : 'border-app-primary-400 text-primary hover:bg-primary/[0.06]',
            )}
          >
            Free chat
          </button>
        ) : null}
        {chips.map(chip => (
          <button
            key={chip.id}
            type="button"
            aria-pressed={filters.tag === chip.id}
            onClick={() => setFilters({ tag: chip.id })}
            className={clsx(
              'shrink-0 rounded-full border px-4 py-1.5 font-app text-[15px] transition-colors',
              filters.tag === chip.id
                ? 'border-primary bg-primary text-white'
                : 'border-app-primary-400 text-primary hover:bg-primary/[0.06]',
            )}
          >
            {chip.label}
          </button>
        ))}
      </ChipRow>

      {/* Hidden while the Free chat chip is on (that list is what it offers); a click turns the chip on. */}
      {filters.freeChat ? null : (
        <FreeChatBanner className="mt-5" onSelect={() => setFilters({ freeChat: true })} />
      )}

      {/* Phones: the app's one-per-row card. Tablet and desktop: a grid of the wider card. */}
      <ul className="mt-5 flex flex-col gap-3 md:hidden">
        {loadingFirstPage
          ? Array.from({ length: 4 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="h-[188px] animate-pulse rounded-[20px] border border-app-primary-100 bg-app-neutral-200"
              />
            ))
          : astrologers.map(astrologer => (
              <li key={astrologer._id}>
                <AstrologerAppCard
                  astrologer={astrologer}
                  href={astrologer.user?._id ? profilePath(astrologer.user._id) : undefined}
                  bookHref={astrologer.user?._id ? packagesPath(astrologer.user._id) : undefined}
                  freeChatHref={freeChatLink(astrologer)}
                />
              </li>
            ))}
      </ul>
      <ul className="mt-6 hidden gap-5 md:grid md:grid-cols-2 xl:grid-cols-3">
        {loadingFirstPage
          ? Array.from({ length: 6 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="h-[268px] animate-pulse rounded-[22px] border border-app-primary-100 bg-app-neutral-200"
              />
            ))
          : astrologers.map(astrologer => (
              <li key={astrologer._id}>
                <AstrologerGridCard
                  astrologer={astrologer}
                  href={astrologer.user?._id ? profilePath(astrologer.user._id) : undefined}
                  bookHref={astrologer.user?._id ? packagesPath(astrologer.user._id) : undefined}
                  freeChatHref={freeChatLink(astrologer)}
                />
              </li>
            ))}
      </ul>

      {list.isError && !astrologers.length ? (
        <div className="py-12 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load astrologers.</p>
          <button
            type="button"
            onClick={() => list.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : null}
      {!loadingFirstPage && !list.isError && !astrologers.length ? (
        <p className="py-12 text-center font-app text-[17px] text-app-primary-900">
          No astrologer found
        </p>
      ) : null}

      <div ref={end} aria-hidden />
      {isFetchingNextPage ? (
        <div
          className="flex justify-center py-6"
          role="status"
          aria-label="Loading more astrologers"
        >
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : hasNextPage ? (
        // Fallback when the scroll trigger doesn't fire (e.g. a jump straight to the footer).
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
    </div>
  );
}
