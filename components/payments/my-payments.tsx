'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Check, Copy, CreditCard, Loader2, Search, X } from 'lucide-react';
import clsx from 'clsx';

import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  TRANSACTION_FILTERS,
  type TransactionFilter,
  type TransactionKind,
  type TransactionsPage,
  type TransactionView,
  nextTransactionsPage,
  transactionTime,
  transactionView,
  transactionsPath,
} from '@/lib/payments/transactions';
import { EmptyState } from '@/components/shared/empty-state';
import { useHeaderSearch } from '@/lib/header-search';

const SEARCH_DELAY_MS = 400;

const KIND_STYLE: Record<TransactionKind, string> = {
  consultation: 'bg-app-secondary-100 text-app-secondary-500',
  remedy: 'bg-app-accent-100 text-app-primary-700',
  gift: 'bg-app-primary-100 text-primary',
  live: 'bg-app-green/10 text-app-green',
};

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-app-accent-100 text-app-primary-700',
  CONFIRMED: 'bg-app-secondary-100 text-app-secondary-500',
  COMPLETED: 'bg-app-green/10 text-app-green',
  CANCELLED: 'bg-app-primary-50 text-app-angry-500',
  placed: 'bg-primary text-white',
  in_transit: 'bg-app-secondary-100 text-app-secondary-500',
  delivered: 'bg-app-green/10 text-app-green',
};

/** The app's My Payments: every payment (consultations, remedies, gifts, live calls), searchable and filterable. */
export function MyPayments({ initialType = 'all' }: { initialType?: TransactionFilter }) {
  const backend = useBackendClient();
  const [searchText, setSearchText] = useState('');
  useHeaderSearch(searchText, setSearchText, 'Search payments');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<SortFilter<TransactionFilter>>({
    sort: initialType,
    from: '',
    to: '',
  });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { sort: type, from, to } = filters;
  const list = useInfiniteQuery({
    queryKey: ['payments', 'history', type, search, from, to],
    queryFn: ({ pageParam }) =>
      backend.get<TransactionsPage>(transactionsPath({ page: pageParam, type, search, from, to })),
    initialPageParam: 1,
    getNextPageParam: last => nextTransactionsPage(last),
    placeholderData: keepPreviousData,
  });
  const cards = useMemo(
    () =>
      (list.data?.pages ?? [])
        .flatMap(p => (Array.isArray(p?.transactions) ? p.transactions : []))
        .map(t => ({ id: t.id, view: transactionView(t) }))
        .filter((c): c is { id: string; view: TransactionView } => c.view !== null),
    [list.data],
  );

  // Infinite scroll, as My Consultations.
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

  const filtered = type !== 'all' || !!from || !!to;

  return (
    <div className="flex w-full flex-col">
      {/* Phones: the sort button sits by the title (the search is the header's magnifier), so no row of its own. */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-normal text-primary lg:text-[34px]">My Payments</h1>
        <div className="lg:hidden">
          <SortSheet
            value={filters}
            defaultSort="all"
            active={filtered}
            onApply={setFilters}
            options={TRANSACTION_FILTERS}
            title="Filter"
            choiceLabel="Payment type"
          />
        </div>
      </div>

      <div className="mb-5 flex items-center justify-end gap-2 max-lg:hidden lg:border-b lg:border-app-primary-400/50 lg:pb-5">
        {/* Phones: the header's magnifier searches this list; the box shows from desktop up (filter stays). */}
        <label className="relative block min-w-0 flex-1 max-lg:hidden lg:w-[380px] lg:flex-none">
          <span className="sr-only">Search</span>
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
        <SortSheet
          value={filters}
          defaultSort="all"
          active={filtered}
          onApply={setFilters}
          options={TRANSACTION_FILTERS}
          title="Filter"
          choiceLabel="Payment type"
        />
      </div>

      {list.isPending ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : list.isError ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your payments.</p>
          <button
            type="button"
            onClick={() => list.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : cards.length === 0 ? (
        // The app's wording (TransactionHistoryList) when nothing is filtered.
        <EmptyState
          title={search || filtered ? 'No payments match your search.' : 'No Transactions Yet'}
          description={
            search || filtered
              ? undefined
              : 'Your consultations, remedy orders, and gifts will appear here.'
          }
        />
      ) : (
        <>
          <ul
            className={clsx(
              'grid gap-3 lg:grid-cols-2 lg:gap-5',
              list.isPlaceholderData && 'opacity-60',
            )}
          >
            {cards.map(({ id, view }) => (
              <li key={id}>
                <PaymentCard id={id} view={view} />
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

/**
 * `id` is the payment's own id: the same "Transaction ID" the astrologer sees on the earning, and what support looks
 * up. The app's card doesn't show it (web only, asked by Rabin 2026-12-13).
 */
function PaymentCard({ id, view }: { id: string; view: TransactionView }) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-2xl bg-app-secondary p-4 font-app">
      <div className="flex items-center gap-2">
        <span
          className={clsx(
            'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
            KIND_STYLE[view.kind],
          )}
        >
          {view.kindLabel}
        </span>
        <span className="flex items-center gap-1 rounded-full border border-app-primary-400 px-2.5 py-0.5 text-[12px] font-semibold text-app-dark">
          {view.method === 'esewa' ? (
            // eslint-disable-next-line @next/next/no-img-element -- static logo
            <img src="/images/payments/esewa.webp" alt="" width={14} height={14} />
          ) : view.method === 'hbl' ? (
            <CreditCard className="h-3.5 w-3.5" aria-hidden />
          ) : null}
          {view.method === 'fonepay' ? (
            <span>
              <span className="text-app-neutral-800">fone</span>
              <span className="text-app-angry-500">pay</span>
            </span>
          ) : (
            view.methodLabel
          )}
        </span>
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="line-clamp-2 text-[17px] font-semibold text-primary">{view.title}</p>
          {view.subtitle ? (
            <p className="text-[14px] text-app-neutral-600">{view.subtitle}</p>
          ) : null}
        </div>
        <p className="shrink-0 text-[17px] font-bold text-primary">{view.amount}</p>
      </div>
      <div className="mt-auto flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] leading-[18px] text-app-neutral-500">Transaction ID</p>
          <p className="truncate font-raleway text-[13px] font-semibold leading-[18px] text-app-dark">
            {id}
          </p>
        </div>
        <CopyId value={id} />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-dashed border-app-primary-400 pt-3">
        <span className="text-[13px] text-app-neutral-600">{transactionTime(view.at)}</span>
        {view.status ? (
          <span
            className={clsx(
              'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
              STATUS_STYLE[view.status.key] ?? 'bg-app-neutral-200 text-app-neutral-700',
            )}
          >
            {view.status.label}
          </span>
        ) : null}
      </div>
    </article>
  );
}

/** Copies the transaction id (to send to support). Says "Copied" for two seconds. */
function CopyId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard
          ?.writeText(value)
          .then(() => setCopied(true))
          .catch(() => {});
      }}
      aria-label={copied ? 'Transaction ID copied' : 'Copy transaction ID'}
      className="flex shrink-0 items-center gap-1 rounded-full border border-app-primary-400 px-2.5 py-1 text-[12px] font-semibold text-primary"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
