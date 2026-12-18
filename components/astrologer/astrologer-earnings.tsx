'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { ChevronDown, Loader2, Search, X } from 'lucide-react';
import clsx from 'clsx';

import { PinnedTop } from '@/components/account/paper';
import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import { EmptyState } from '@/components/shared/empty-state';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  EARNING_FILTERS,
  EARNING_STATUSES,
  type Earning,
  type EarningFilter,
  type EarningSource,
  type EarningStatusKey,
  type EarningsSummary,
  checkEarningsPage,
  checkEarningsSummary,
  earningAmount,
  earningDetail,
  earningSource,
  earningStatus,
  earningTime,
  earningsKey,
  earningsPath,
  earningsSummaryPath,
  nextEarningsSkip,
  payoutBreakdown,
  sourceRows,
  SOURCE_LABEL,
} from '@/lib/astrologer/earnings';
import { useHeaderSearch } from '@/lib/header-search';

const SEARCH_DELAY_MS = 400;

/** The app's source tags, in the web app's palette (same as My Payments' kind chips). */
const SOURCE_STYLE: Record<EarningSource, string> = {
  consultation: 'bg-app-secondary-100 text-app-secondary-500',
  live_call: 'bg-app-green/10 text-app-green',
  gift: 'bg-app-primary-100 text-primary',
  remedy: 'bg-app-accent-100 text-app-primary-700',
};

/** The app's status badges: completed solid maroon, paid out blue, adjusted red, pending gold. */
const STATUS_STYLE: Record<EarningStatusKey, string> = {
  completed: 'border-primary bg-primary text-white',
  'paid out': 'border-app-secondary-300 bg-app-secondary-100 text-app-secondary-500',
  adjusted: 'border-app-angry-100 bg-app-primary-50 text-primary',
  pending: 'border-app-accent-500 bg-app-secondary text-app-primary-700',
};

const EMPTY_FILTERS: SortFilter<EarningFilter> = {
  sort: 'all',
  from: '',
  to: '',
  status: '',
  min: '',
  max: '',
};

/**
 * The app's My Earnings: totals (revenue, withdrawn, pending to withdraw), earnings by source, then every earning,
 * searchable by client and filterable by kind, status, booking dates and amount. Phones copy the app; desktop puts the
 * totals in a banner and the list in two columns.
 */
export function AstrologerEarnings() {
  const backend = useBackendClient();
  const { data: session } = useSession();
  const userId = session?.user?.id ?? '';

  const [searchText, setSearchText] = useState('');
  useHeaderSearch(searchText, setSearchText, 'Search by client name');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  const summary = useQuery({
    queryKey: [...earningsKey(userId), 'summary'],
    queryFn: async () => checkEarningsSummary(await backend.bare.get(earningsSummaryPath(userId))),
    enabled: !!userId,
    refetchOnWindowFocus: true,
  });

  const { sort: filter, from, to, status = '', min = '', max = '' } = filters;
  const list = useInfiniteQuery({
    queryKey: [...earningsKey(userId), 'list', filter, search, status, from, to, min, max],
    queryFn: async ({ pageParam }) =>
      checkEarningsPage(
        await backend.bare.get(
          earningsPath(userId, { skip: pageParam, filter, search, status, from, to, min, max }),
        ),
      ),
    initialPageParam: 0,
    getNextPageParam: (_last, pages) => nextEarningsSkip(pages),
    enabled: !!userId,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });
  const earnings = useMemo(() => (list.data?.pages ?? []).flatMap(p => p.earnings), [list.data]);

  // Infinite scroll, as My Payments.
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

  const filtered = filter !== 'all' || !!status || !!from || !!to || !!min || !!max;
  const loading = !userId || list.isPending;

  return (
    <div className="flex w-full flex-col">
      {/* The app puts search and filter in the header, above the totals: on phones the filter sits by the title and
          the search is the header's magnifier. Desktop keeps both by the list. */}
      {/* Phones: the title and the filter stay put while the rest scrolls under them (boss, 2026-12-18). */}
      <PinnedTop anyHeight className="mb-4 flex items-center justify-between gap-3 pb-2">
        <h1 className="text-[28px] font-normal text-primary lg:text-[34px]">My Earnings</h1>
        <div className="lg:hidden">
          <EarningsFilter filters={filters} setFilters={setFilters} active={filtered} />
        </div>
      </PinnedTop>

      {summary.data ? <SummaryHeader summary={summary.data} /> : null}

      <div className="mb-3 flex items-center justify-between gap-4 lg:mb-5 lg:mt-2 lg:border-b lg:border-app-primary-400/50 lg:pb-5">
        <h2 className="font-raleway text-[20px] font-semibold text-primary lg:text-[22px]">
          Recent Transactions
        </h2>
        <div className="hidden lg:block">
          <SearchAndFilter
            searchText={searchText}
            setSearchText={setSearchText}
            filters={filters}
            setFilters={setFilters}
            active={filtered}
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : list.isError ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your earnings.</p>
          <button
            type="button"
            onClick={() => {
              void list.refetch();
              void summary.refetch();
            }}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : earnings.length === 0 ? (
        <EmptyState
          title={search || filtered ? 'No transactions found.' : 'No Transactions Yet'}
          description={
            search || filtered
              ? undefined
              : 'Your consultation, remedy, and gift earnings will appear here.'
          }
        />
      ) : (
        <>
          <ul
            className={clsx(
              // grid-cols-1 + min-w-0 items: cards may shrink below their content on 320 px phones.
              'grid grid-cols-1 items-start gap-2.5 lg:grid-cols-2 lg:gap-5',
              list.isPlaceholderData && 'opacity-60',
            )}
          >
            {earnings.map(e => (
              <li key={e.id} className="min-w-0">
                <EarningCard earning={e} />
              </li>
            ))}
          </ul>
          <div ref={end} />
          {isFetchingNextPage ? (
            <Loader2
              className="mx-auto my-6 h-6 w-6 animate-spin text-primary"
              aria-label="Loading"
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function SearchAndFilter({
  searchText,
  setSearchText,
  filters,
  setFilters,
  active,
}: {
  searchText: string;
  setSearchText: (v: string) => void;
  filters: SortFilter<EarningFilter>;
  setFilters: (v: SortFilter<EarningFilter>) => void;
  active: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      {/* Phones: the header's magnifier searches this list; the box shows from desktop up (filter stays). */}
      <label className="relative block min-w-0 flex-1 max-lg:hidden lg:w-[340px] lg:flex-none">
        <span className="sr-only">Search by client name</span>
        <input
          type="search"
          value={searchText}
          onChange={e => setSearchText(e.target.value)}
          placeholder="Search"
          enterKeyHint="search"
          className="h-[48px] w-full rounded-full border border-app-primary-400 bg-transparent pl-5 pr-12 font-app text-[16px] text-app-primary-900 outline-none focus:border-primary lg:h-11 lg:border-primary lg:bg-app-secondary [&::-webkit-search-cancel-button]:hidden"
        />
        {searchText ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearchText('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
        )}
      </label>
      <EarningsFilter filters={filters} setFilters={setFilters} active={active} />
    </div>
  );
}

function EarningsFilter({
  filters,
  setFilters,
  active,
}: {
  filters: SortFilter<EarningFilter>;
  setFilters: (v: SortFilter<EarningFilter>) => void;
  active: boolean;
}) {
  return (
    <SortSheet
      value={filters}
      defaultSort="all"
      active={active}
      onApply={setFilters}
      options={EARNING_FILTERS}
      title="Sort & Filter"
      choiceLabel="Earning type"
      statuses={EARNING_STATUSES}
      amountRange
    />
  );
}

/** The app's EarningsSummaryHeader. */
function SummaryHeader({ summary }: { summary: EarningsSummary }) {
  const rows = sourceRows(summary);
  const { totals } = summary;
  return (
    <div className="mb-5 flex flex-col gap-4 lg:mb-8 lg:gap-6">
      {/* Phones: the app's three cards in a row. */}
      <dl className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="flex flex-col justify-between rounded-xl border border-primary bg-primary px-2.5 py-3">
          <dt className="mb-1.5 font-app text-[11px] leading-[14px] text-white/85">
            Total Revenue
          </dt>
          <dd className="break-words font-raleway text-[13px] font-semibold text-white">
            {earningAmount(totals.totalNet)}
          </dd>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-app-primary-100 bg-app-secondary px-2.5 py-3">
          <dt className="mb-1.5 font-app text-[11px] leading-[14px] text-app-neutral-500">
            Withdrawn
          </dt>
          <dd className="break-words font-raleway text-[13px] font-semibold text-app-neutral-800">
            {earningAmount(totals.withdrawnNet)}
          </dd>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-app-primary-100 bg-app-secondary px-2.5 py-3">
          <dt className="mb-1.5 font-app text-[11px] leading-[14px] text-app-neutral-500">
            Pending to Withdraw
          </dt>
          <dd className="break-words font-raleway text-[13px] font-semibold text-app-primary-700">
            {earningAmount(totals.pendingNet)}
          </dd>
        </div>
      </dl>

      {/* Desktop: one banner, like Analytics. */}
      <section className="hidden flex-wrap items-center justify-between gap-6 rounded-[22px] bg-primary px-8 py-7 text-app-secondary shadow-[0_18px_40px_-24px_rgba(63,5,6,0.8)] lg:flex">
        <div className="min-w-0">
          <p className="font-app text-[15px] font-semibold text-app-accent-300">Total Revenue</p>
          <p className="mt-2 whitespace-nowrap font-app text-[38px] font-bold leading-none">
            {earningAmount(totals.totalNet)}
          </p>
          <p className="mt-2 font-app text-[14px] text-app-secondary/75">
            After commission, everything you have earned on AstroSewa.
          </p>
        </div>
        <dl className="flex flex-wrap gap-3">
          <div className="min-w-[180px] rounded-2xl bg-app-secondary/10 px-5 py-4 ring-1 ring-app-secondary/15">
            <dt className="font-app text-[14px] text-app-secondary/80">Withdrawn</dt>
            <dd className="mt-1 whitespace-nowrap font-app text-[24px] font-bold leading-none">
              {earningAmount(totals.withdrawnNet)}
            </dd>
          </div>
          <div className="min-w-[180px] rounded-2xl bg-app-secondary/10 px-5 py-4 ring-1 ring-app-secondary/15">
            <dt className="font-app text-[14px] text-app-secondary/80">Pending to Withdraw</dt>
            <dd className="mt-1 whitespace-nowrap font-app text-[24px] font-bold leading-none text-app-accent-300">
              {earningAmount(totals.pendingNet)}
            </dd>
          </div>
        </dl>
      </section>

      {rows.length ? (
        <section>
          <h2 className="mb-2 font-raleway text-[20px] font-semibold text-primary lg:mb-4 lg:text-[22px]">
            Earnings by Source
          </h2>
          <ul className="rounded-xl border border-app-primary-100 bg-app-secondary px-3 py-1 lg:grid lg:grid-cols-2 lg:gap-5 lg:border-0 lg:bg-transparent lg:p-0 xl:grid-cols-4">
            {rows.map(({ source, label, data }) => (
              <li
                key={source}
                className="flex items-center gap-2 py-2.5 lg:flex-col lg:items-start lg:gap-3 lg:rounded-[20px] lg:border lg:border-app-primary-100 lg:bg-app-secondary lg:p-5 lg:shadow-[0_10px_26px_-20px_rgba(92,56,23,0.6)]"
              >
                <span
                  className={clsx(
                    'rounded-md px-2 py-0.5 font-raleway text-[11px] font-semibold lg:text-[12px]',
                    SOURCE_STYLE[source],
                  )}
                >
                  {label}
                </span>
                <span className="flex-1 font-app text-[12px] text-app-neutral-500 lg:order-last lg:text-[14px]">
                  {data.count} {data.count === 1 ? 'transaction' : 'transactions'}
                </span>
                <span className="font-raleway text-[13px] font-semibold text-app-neutral-800 lg:font-app lg:text-[24px] lg:font-bold lg:text-primary">
                  {earningAmount(data.totalNet)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** The app's EarningsTransactionCard: tap to show the payout breakdown. */
function EarningCard({ earning }: { earning: Earning }) {
  const [open, setOpen] = useState(false);
  const source = earningSource(earning);
  const status = earningStatus(earning.status);
  const breakdown = payoutBreakdown(earning);
  // The time is shown once, under Payment Date (with its time zone), not again in the description.
  const detail = earningDetail(earning);

  return (
    <article className="rounded-xl border border-app-primary-100 bg-app-secondary font-app shadow-[0_2px_8px_rgba(28,28,28,0.08)]">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="block w-full px-4 py-3.5 text-left"
      >
        <span
          className={clsx(
            'mb-2 inline-block rounded-[10px] px-2.5 py-0.5 text-[11px] font-semibold',
            SOURCE_STYLE[source],
          )}
        >
          {SOURCE_LABEL[source]}
        </span>

        <span className="flex items-start justify-between gap-2.5">
          <span className="line-clamp-2 min-w-0 flex-1 text-[16px] font-semibold leading-[22px] text-primary">
            {earning.sourceTitle || 'Earning'}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-[18px] font-bold leading-[22px] text-primary">
              {earningAmount(earning.netAmount, earning.currency)}
            </span>
            <span
              className={clsx(
                'min-w-[88px] rounded-full border px-2 py-0.5 text-center font-raleway text-[12px] font-semibold capitalize leading-[18px]',
                STATUS_STYLE[status],
              )}
            >
              {status}
            </span>
          </span>
        </span>

        <span className="mt-2 line-clamp-2 block text-[14px] font-medium leading-5 text-app-dark">
          {detail.text}
        </span>

        <span className="mt-2.5 flex items-start justify-between gap-3.5">
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] leading-[18px] text-app-neutral-500">
              Transaction ID
            </span>
            <span className="block truncate font-raleway text-[13px] font-semibold leading-[18px] text-app-dark">
              {earning.paymentId}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-[12px] leading-[18px] text-app-neutral-500">
              Payment Date
            </span>
            <span className="block text-[13px] font-medium leading-[18px] text-app-primary-600">
              {earningTime(earning)}
            </span>
            {detail.zone ? (
              <span className="block text-[11px] leading-[16px] text-app-neutral-500">
                {detail.zone}
              </span>
            ) : null}
          </span>
        </span>

        <span className="mt-2 flex items-center justify-end gap-1 text-[12px] font-medium text-app-neutral-500">
          {open ? 'Hide details' : 'View details'}
          <ChevronDown
            className={clsx('h-3.5 w-3.5 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </span>
      </button>

      {open ? (
        <div className="mx-4 flex flex-col gap-2 border-t border-app-primary-100 pb-3.5 pt-3">
          <p className="text-[13px] font-semibold text-primary">Payout Breakdown</p>
          <div className="flex min-h-[26px] items-center justify-between gap-2.5 text-[13px]">
            <span className="text-app-neutral-500">{breakdown.grossLabel}</span>
            <span className="text-right font-raleway font-medium text-app-dark">
              {breakdown.gross}
            </span>
          </div>
          <div className="border-b border-app-primary-100" />
          <div className="flex min-h-[26px] items-center justify-between gap-2.5 text-[13px]">
            <span className="text-app-neutral-500">{breakdown.feeLabel}</span>
            <span className="text-right font-raleway font-medium text-app-dark">
              {breakdown.fee}
            </span>
          </div>
          <div className="border-b border-app-primary-100" />
          <div className="flex items-center justify-between gap-2.5 rounded-lg bg-app-accent-100 px-2 py-1.5 text-[13px]">
            <span className="font-semibold text-primary">{breakdown.netLabel}</span>
            <span className="text-right font-raleway text-[14px] font-bold text-primary">
              {breakdown.net}
            </span>
          </div>
        </div>
      ) : null}
    </article>
  );
}
