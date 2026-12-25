'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Loader2, Search, X } from 'lucide-react';
import clsx from 'clsx';

import { AstrologerAppCard } from '@/components/astrologers/astrologer-app-card';
import { FilterSheet, ResetFiltersButton } from '@/components/astrologers/filter-sheet';
import { AstrologerGridCard } from '@/components/astrologers/astrologer-grid-card';
import { PinnedTop } from '@/components/account/paper';
import { FreeChatBanner } from '@/components/booking/free-chat-banner';
import { ChipRow } from '@/components/shared/chip-row';
import type { Astrologer } from '@/components/pages/landing/talk-to-our-astrologer/types';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { accountKind } from '@/lib/auth/account';
import { useFreeChatLink, useFreeChatStatus } from '@/hooks/use-free-chat';
import {
  activeFilterCount,
  ALL_TAGS,
  DEFAULT_FILTERS,
  filtersFromSearch,
  hasAnyFilter,
  type ListFilters,
  listQuery,
  nextPage,
  profilePath,
  searchFromFilters,
} from '@/lib/astrologers/list';
import { packagesPath } from '@/lib/booking/packages';
import { useHeaderSearch } from '@/lib/header-search';

type Tag = { _id?: string; name?: string };
type Language = { id: string; name: string };
type Gender = { value: string; label: string };

const SEARCH_DELAY_MS = 400;

/** Astro Connect (the app's AstroConnectScreen): open to guests; a card's profile asks them to log in. */
const LIST_MEMORY_KEY = 'astro-connect-list';

/** This session's last Astro Connect query ('' = none or no storage). Client only. */
function savedListSearch(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sessionStorage.getItem(LIST_MEMORY_KEY) ?? '';
  } catch {
    return '';
  }
}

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
  // Signed in, the phone header is the app's bar with its own search (it opens a search box in the bar here), so the
  // page starts with the app's row: funnel + chips, no title or search box (boss, 2026-12-16). Desktop is unchanged.
  const { data: session } = useSession();
  const kind = accountKind(session?.user?.roles);
  const appTop = kind === 'client' || kind === 'astrologer';

  const setFilters = (next: Partial<ListFilters>) => {
    // A choice made here ends any pending restore (e.g. tapping "All" makes the URL plain on purpose).
    setArrivalRestore('');
    router.replace(`${pathname}${searchFromFilters({ ...filters, ...next })}`, { scroll: false });
  };

  // Remember the choices for this browser session (boss, 2026-12-16): coming back from another tab to a plain
  // /astrologers brings back the last Free chat / category / sort / filters / search. A link that asks for something
  // (the banner's ?free=1, a header search's ?q=) wins. The list waits for that so it doesn't load everyone first.
  const plainVisit = !searchParams?.toString();
  // Read once, on arrival only.
  const [arrivalRestore, setArrivalRestore] = useState(() =>
    searchParams?.toString() ? '' : savedListSearch(),
  );
  const restoreTo = plainVisit ? arrivalRestore : '';
  useEffect(() => {
    if (restoreTo) router.replace(`${pathname}${restoreTo}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per arrival at a plain list
  }, [restoreTo]);
  useEffect(() => {
    if (restoreTo) return;
    try {
      sessionStorage.setItem(LIST_MEMORY_KEY, searchFromFilters(filters));
    } catch {
      // Private mode without storage: nothing to remember.
    }
  }, [filters, restoreTo]);

  // The box updates the URL once typing pauses, like the app's debounce.
  const [searchText, setSearchText] = useState(filters.search);
  const typed = useRef(false);
  // Signed in on phones the header's magnifier is this list's search (the box here shows from desktop up).
  useHeaderSearch(
    searchText,
    value => {
      typed.current = true;
      setSearchText(value);
    },
    'Search Astrologers',
    appTop,
  );
  useEffect(() => {
    if (!typed.current) return;
    const timer = setTimeout(() => {
      // A Reset in between already cleared the search.
      if (!typed.current) return;
      typed.current = false;
      if (searchText.trim() !== filters.search.trim()) setFilters({ search: searchText });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text starts the timer
  }, [searchText]);

  const resetAll = () => {
    typed.current = false;
    setSearchText('');
    setFilters(DEFAULT_FILTERS);
  };
  const resetSheet = () =>
    setFilters({
      sort: DEFAULT_FILTERS.sort,
      languages: DEFAULT_FILTERS.languages,
      gender: DEFAULT_FILTERS.gender,
    });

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
    enabled: isResolved && !restoreTo,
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
  // With Free chat on, "All" isn't lit: only Free chat is (boss, 2026-12-16). A category stays lit with it.
  const chipOn = (id: string) =>
    id === ALL_TAGS ? filters.tag === ALL_TAGS && !filters.freeChat : filters.tag === id;
  const showFreeChatChip = freeChatStatus.data?.state === 'available' || filters.freeChat;
  const loadingFirstPage = !isResolved || (list.isPending && !list.data);
  const languageOptions = (languages.data?.languages ?? []).map(l => ({
    value: l.name,
    label: l.name,
  }));
  const genderOptions = Array.isArray(genders.data) ? genders.data : [];
  // The app's chip (categoryChip): 16/22 regular text, 16 x 6 px padding, a thin primary800 line; desktop keeps its own.
  const chipClass =
    'shrink-0 rounded-[20px] border px-4 py-1.5 font-app text-[16px] leading-[22px] transition-colors lg:rounded-full lg:text-[15px] lg:leading-normal';
  const chipOffClass =
    'border-app-primary-800 text-app-primary-800 lg:border-app-primary-400 lg:hover:bg-primary/[0.06]';
  const chipButtons = (
    <>
      {showFreeChatChip ? (
        <button
          type="button"
          aria-pressed={filters.freeChat}
          onClick={() => setFilters({ freeChat: !filters.freeChat })}
          className={clsx(
            chipClass,
            filters.freeChat
              ? 'border-app-primary-800 bg-app-primary-800 text-white'
              : chipOffClass,
          )}
        >
          Free chat
        </button>
      ) : null}
      {chips.map(chip => (
        <button
          key={chip.id}
          type="button"
          aria-pressed={chipOn(chip.id)}
          // "All" means everyone: it also turns Free chat off.
          onClick={() =>
            setFilters(chip.id === ALL_TAGS ? { tag: ALL_TAGS, freeChat: false } : { tag: chip.id })
          }
          className={clsx(
            chipClass,
            chipOn(chip.id) ? 'border-app-primary-800 bg-app-primary-800 text-white' : chipOffClass,
          )}
        >
          {chip.label}
        </button>
      ))}
    </>
  );

  return (
    // `data-paper-cream`: the app's Astro Connect has a cream base under its paper (see AccountShell).
    <div className="w-full" data-paper-cream>
      <h1
        className={clsx(
          'mb-5 text-[28px] font-normal text-primary lg:text-[34px]',
          appTop && 'hidden lg:block',
        )}
      >
        Talk to Astrologer
      </h1>

      <div className={clsx('flex gap-3', appTop && 'hidden lg:flex')}>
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
            className="h-[48px] w-full rounded-full border border-app-primary-400 bg-transparent pl-5 pr-11 font-app text-[16px] text-app-primary-900 outline-none focus:border-primary [&::-webkit-search-cancel-button]:hidden"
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
          languages={languageOptions}
          genders={genderOptions}
          onApply={setFilters}
        />
        <ResetFiltersButton
          active={hasAnyFilter({ ...filters, search: searchText })}
          onReset={resetAll}
        />
      </div>

      {/* Signed in on phones: the chips and the free chat banner stay pinned under the header while the list
          scrolls, like the app (boss, 2026-12-16). The chips sit in a solid band, flush with the header (-mt-2 undoes
          the page's top padding); the banner sits under it on the paper, as in the app, not inside the band. The app's filterContainer: 8 px above and below the 36 px chips,
          12 px after the filter button. It is raised there (elevation 10): a soft shadow underneath, and a faint
          one on the header's bottom edge (`data-raised-bar`, globals.css). */}
      <Top pinned={appTop}>
        <div
          data-raised-bar={appTop ? '' : undefined}
          className={clsx(
            appTop &&
              'max-lg:relative max-lg:z-[1] max-lg:-mx-4 max-lg:-mt-2 max-lg:bg-app-secondary max-lg:px-4 max-lg:py-2 max-lg:shadow-[0_4px_10px_-1px_rgba(0,0,0,0.165)]',
          )}
        >
          {appTop ? (
            <div className="flex items-center gap-3 lg:hidden">
              <FilterSheet
                variant="icon"
                filters={filters}
                languages={languageOptions}
                genders={genderOptions}
                onApply={setFilters}
              />
              <ResetFiltersButton
                variant="compact"
                active={activeFilterCount(filters) > 0}
                onReset={resetSheet}
              />
              {/* Like the app's row: 16 px between chips, cut at both ends (no bleed to the screen edges). */}
              <ChipRow className="min-w-0 flex-1" rowClassName="gap-4 max-lg:mx-0 max-lg:px-0">
                {chipButtons}
              </ChipRow>
            </div>
          ) : null}
          <ChipRow className={clsx('mt-4', appTop && 'hidden lg:block')}>{chipButtons}</ChipRow>
        </div>

        {/* Hidden while the Free chat chip is on (that list is what it offers); a click turns the chip on. */}
        {filters.freeChat ? null : (
          <FreeChatBanner
            className={appTop ? 'mt-2 lg:mt-5' : 'mt-5'}
            onSelect={() => setFilters({ freeChat: true })}
          />
        )}
      </Top>

      {/* Phones: the app's one-per-row card. Tablet and desktop: a grid of the wider card. */}
      {/* 8 px under the pinned band, 16 px between cards (the app's list). */}
      <ul className={clsx('flex flex-col gap-4 md:hidden', appTop ? 'mt-2' : 'mt-5')}>
        {loadingFirstPage
          ? Array.from({ length: 4 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="h-[199px] animate-pulse rounded-2xl border border-app-primary-100 bg-app-neutral-200"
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

/** The page's top block: pinned on the paper for the signed-in phone layout, plain otherwise. */
function Top({ pinned, children }: { pinned: boolean; children: React.ReactNode }) {
  return pinned ? <PinnedTop anyHeight>{children}</PinnedTop> : <div>{children}</div>;
}
