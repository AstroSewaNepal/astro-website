'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import {
  matchesRemedy,
  nextRemediesPage,
  remediesListPath,
  remedyPrice,
  type Remedy,
  type RemedyCategory,
} from '@/lib/remedies/catalogue';
import { categoryArtKey, categoryHeaderPhoto, categoryTitle } from '@/lib/remedies/design';

import { RemedyCard, RemedyCardSkeleton } from './remedy-card';
import { GoToCartBar } from './remedy-bits';
import { CategoryHero, DesignSearchBox } from './remedy-design-header';
import { useRemedyPaths } from './remedy-paths';
import { ChipRow } from '@/components/shared/chip-row';
import { EmptyState } from '@/components/shared/empty-state';
import { PaperLayer } from '@/components/account/paper';

type Tag = { _id?: string; name?: string };

/** Sort & filter of a category's products (boss, 2026-12-18; web only, the app has none). */
type RemedySort = 'default' | 'price_low_high' | 'price_high_low' | 'name_az' | 'discount';
const SORTS: { id: RemedySort; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'price_low_high', label: 'Price: Low to High' },
  { id: 'price_high_low', label: 'Price: High to Low' },
  { id: 'name_az', label: 'Name: A - Z' },
  { id: 'discount', label: 'Biggest Discount' },
];
const NO_FILTER: SortFilter<RemedySort> = { sort: 'default', from: '', to: '', min: '', max: '' };

/**
 * The app's RemedyListScreen: one category's products, 10 per page, with search and expertise chips. Like the
 * app, search and chips filter the pages already loaded (the backend list has no search).
 */
export function RemedyList({ categoryId }: { categoryId: string }) {
  const backend = useBackendClient();
  const paths = useRemedyPaths();
  const { countryCode, isResolved } = useBuyerCountry();
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search);
  const [tag, setTag] = useState<string | null>(null);
  const [filters, setFilters] = useState<SortFilter<RemedySort>>(NO_FILTER);
  const filtering = filters.sort !== 'default' || !!filters.min || !!filters.max;

  // The title comes from the (cached) category list, so a shared link shows it too.
  const categories = useQuery({
    queryKey: ['remedies', 'categories'],
    queryFn: () => backend.get<RemedyCategory[]>('/remedies-categories'),
    staleTime: 10 * 60 * 1000,
  });
  const category = Array.isArray(categories.data)
    ? categories.data.find(c => c._id === categoryId)
    : undefined;

  const tags = useQuery({
    queryKey: ['astrologer-tags', 'expertise'],
    queryFn: () => backend.get<Tag[]>('/astrologer-tags?type=expertise'),
    staleTime: 60 * 60 * 1000,
  });

  const list = useInfiniteQuery({
    queryKey: ['remedies', 'list', categoryId, countryCode],
    queryFn: async ({ pageParam }) => {
      const res = await backend.request<Remedy[]>(
        'GET',
        remediesListPath(pageParam, categoryId, countryCode),
      );
      return { remedies: Array.isArray(res.data) ? res.data : [], pagination: res.pagination };
    },
    initialPageParam: 1,
    getNextPageParam: last => nextRemediesPage(last.pagination, last.remedies.length),
    placeholderData: keepPreviousData,
    // Wait for the country so prices don't show in NPR first and then switch.
    enabled: isResolved,
  });

  const all = useMemo(() => {
    const seen = new Set<string>();
    return (list.data?.pages ?? [])
      .flatMap(p => p.remedies)
      .filter(r => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  }, [list.data]);
  const remedies = useMemo(() => {
    const min = filters.min ? Number(filters.min) : null;
    const max = filters.max ? Number(filters.max) : null;
    const shown = all.filter(r => {
      if (!matchesRemedy(r, query, tag)) return false;
      const price = remedyPrice(r).value;
      return (min === null || price >= min) && (max === null || price <= max);
    });
    const price = (r: Remedy) => remedyPrice(r).value;
    if (filters.sort === 'price_low_high') shown.sort((a, b) => price(a) - price(b));
    else if (filters.sort === 'price_high_low') shown.sort((a, b) => price(b) - price(a));
    else if (filters.sort === 'name_az') shown.sort((a, b) => a.name.localeCompare(b.name));
    else if (filters.sort === 'discount') shown.sort((a, b) => b.discount - a.discount);
    return shown;
  }, [all, query, tag, filters]);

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
  // The server sends the products page by page in its own order, so a sort or a price range needs all of them:
  // the remaining pages load in the background while one is on.
  useEffect(() => {
    if (filtering && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [filtering, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const chips = [
    { id: null as string | null, label: 'All' },
    ...(Array.isArray(tags.data) ? tags.data : [])
      .filter((t): t is Required<Tag> => Boolean(t._id && t.name))
      .map(t => ({ id: t.name as string | null, label: t.name })),
  ];
  const loadingFirstPage = !isResolved || (list.isPending && !list.data);

  const title = categoryTitle(category?.title) || 'Remedies';
  const art = categoryArtKey(category?.title);
  const sortSheet = (
    <SortSheet
      value={filters}
      defaultSort="default"
      active={filtering}
      onApply={setFilters}
      options={SORTS}
      dateRange={false}
      amountRange
      amountLabel="Price Range"
    />
  );
  const chipRow = (className: string, chipClass: (active: boolean) => string) => (
    <ChipRow className={className} rowClassName="gap-2.5 pb-1">
      {chips.map(chip => (
        <button
          key={chip.id ?? 'all'}
          type="button"
          aria-pressed={tag === chip.id}
          onClick={() => setTag(tag === chip.id ? null : chip.id)}
          className={chipClass(tag === chip.id)}
        >
          {chip.label}
        </button>
      ))}
    </ChipRow>
  );

  return (
    <div className="flex w-full flex-col">
      {/* The design (Figma "Puja & Rituals1"): the category's photo top (on phones its button row stays pinned; on
          desktop it is one rounded banner), then the search box and the chips. The filter button beside the
          search box is the web's own (boss, 2026-12-18); the design has none.
          Phones: the whole top stays put and only the products scroll, like the app (boss, 2026-12-19). It carries
          its own copy of the shell's paper (as PinnedTop does) so the cards disappear under it. Short screens
          (under 600px) scroll it away to leave the list room. */}
      <div className="max-lg:relative max-lg:z-30 max-lg:-mx-4 max-lg:-mt-2 max-lg:px-4 max-lg:pb-3 max-lg:pt-2 max-lg:[@media(min-height:600px)]:sticky max-lg:[@media(min-height:600px)]:top-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 hidden [clip-path:inset(0)] max-lg:block"
        >
          <PaperLayer className="fixed inset-0" />
        </div>
        <CategoryHero
          title={title}
          description={category?.description}
          photo={art ? categoryHeaderPhoto(art) : (category?.image?.url ?? null)}
          backHref={paths.home}
        />
        <div className="mx-1 mt-4 flex items-center gap-2 lg:mx-0 lg:mt-5">
          <DesignSearchBox
            value={search}
            onChange={setSearch}
            label="Search remedies"
            className="lg:max-w-[520px]"
          />
          {sortSheet}
        </div>
        {chipRow('mx-1 mt-4 lg:mx-0', active =>
          clsx(
            'h-8 shrink-0 rounded-[16px] px-4 font-raleway text-[14px] leading-4 transition-colors',
            active
              ? 'bg-app-primary-800 text-[#FFFAE6]'
              : 'border border-app-primary-800 text-app-primary-800 hover:bg-app-primary-800/[0.06]',
          ),
        )}
      </div>

      {list.isError && !all.length ? (
        <div className="py-16 text-center text-[17px] text-app-primary-900">
          <p>We could not load the remedies.</p>
          <button
            type="button"
            onClick={() => list.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : !loadingFirstPage && remedies.length === 0 ? (
        <EmptyState
          title="No Remedies Found"
          description={
            all.length ? 'Nothing matches your search.' : 'No remedies are available at the moment.'
          }
        />
      ) : (
        // The design's grid: 16px under the chips (12 of it inside the pinned top on phones), two columns 8px apart, rows 12px apart.
        <ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-3 max-lg:mx-1 md:grid-cols-3 lg:mt-5 lg:grid-cols-4 lg:gap-3 xl:grid-cols-5">
          {loadingFirstPage
            ? Array.from({ length: 6 }, (_, i) => (
                <li key={i}>
                  <RemedyCardSkeleton />
                </li>
              ))
            : remedies.map(remedy => (
                <li key={remedy.id} className="flex">
                  <RemedyCard remedy={remedy} />
                </li>
              ))}
        </ul>
      )}

      <div ref={end} aria-hidden />
      {isFetchingNextPage ? (
        <div className="flex justify-center py-6" role="status" aria-label="Loading more remedies">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : hasNextPage ? (
        <div className="flex justify-center py-6">
          <button
            type="button"
            onClick={() => void fetchNextPage()}
            className="rounded-full bg-primary px-6 py-2.5 text-[16px] text-white"
          >
            Show more
          </button>
        </div>
      ) : null}

      {/* The big floating "Go to Cart" of the old layout, back beside the design's cart button (boss, 2026-12-20). */}
      <GoToCartBar />
    </div>
  );
}
