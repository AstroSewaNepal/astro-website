'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Check, Copy, EllipsisVertical, Flag, Loader2, Search, Wallet, X } from 'lucide-react';
import clsx from 'clsx';

import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  TRANSACTION_FILTERS,
  type TransactionFilter,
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

/** Where the card's Report goes (the app's: its report button opens Customer Support). */
const SUPPORT_PATH = '/client/support';
// The card's menu is drawn outside the page, so it carries the app font and colours itself.
const MENU_CONTENT = 'min-w-40 border-[#e8ddd0] bg-[#F8F3DF] p-2 font-app';
const MENU_ITEM =
  'gap-2 text-[15px] font-semibold text-[#611508] focus:bg-[#efe4d2] focus:text-[#611508]';

/** The app's My Payments: every payment (consultations, plans, remedies, gifts, live calls), searchable and filterable. */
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
        <DesignLoading />
      ) : list.isError ? (
        <DesignError onRetry={() => void list.refetch()} />
      ) : cards.length === 0 ? (
        // The app's wording (TransactionHistoryList) when nothing is filtered.
        <EmptyState
          title={search || filtered ? 'No payments match your search.' : 'No Transactions Yet'}
          description={
            search || filtered
              ? 'Try a different search or filter.'
              : 'Your consultations, subscriptions, remedy orders, and gifts will appear here.'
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
 * The design's order card (Figma "Transaction History", boss 2026-12-21) for every kind of payment: the id and the
 * time on top, what was paid for with its price, then the total and the status. Our own content stays in it: the
 * kind and the payment method beside the status, and the id can be copied.
 * `id` is the payment's own id: the same "Transaction ID" the astrologer sees on the earning, and what support
 * looks up. A remedy order shows its tracking number on top instead, and keeps the payment id in the menu.
 */
function PaymentCard({ id, view }: { id: string; view: TransactionView }) {
  const shownId = view.orderId ?? id;
  const idLabel = view.orderId ? 'Order ID' : 'Transaction ID';
  const [date, time] = transactionTime(view.at).split(' · ');
  return (
    <article className="flex h-full flex-col rounded-[12px] border border-[#BE7B71] bg-[#FFFAE6] p-3 font-app shadow-[2px_2px_8px_rgba(0,0,0,0.25)]">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={LABEL}>{idLabel}</p>
          <p className="flex items-center gap-1">
            <span className={clsx(VALUE, 'min-w-0 truncate')}>{shownId}</span>
            <CopyId value={shownId} label={idLabel} />
          </p>
        </div>
        <div className="shrink-0">
          <p className={LABEL}>Date &amp; Time</p>
          {/* Narrow phones: the time goes under the date, so the id keeps some room. */}
          <p className={clsx(VALUE, 'flex flex-col min-[380px]:flex-row min-[380px]:gap-1')}>
            <span>{date}</span>
            {time ? <span className="max-[379px]:hidden">|</span> : null}
            {time ? <span>{time}</span> : null}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="More"
            className="-mr-1 -mt-0.5 flex h-7 w-6 shrink-0 items-center justify-center rounded-md text-app-primary-800 outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <EllipsisVertical className="h-5 w-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className={MENU_CONTENT}>
            {view.orderId ? (
              <DropdownMenuItem
                className={MENU_ITEM}
                onSelect={() => void navigator.clipboard?.writeText(id).catch(() => {})}
              >
                <Copy className="h-4 w-4" aria-hidden />
                Copy transaction ID
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem asChild className={MENU_ITEM}>
              <Link href={SUPPORT_PATH}>
                <Flag className="h-4 w-4" aria-hidden />
                Report
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ul className="my-3 flex flex-col gap-2.5 border-y border-[#BE7B71]/50 py-3">
        {view.lines.map((line, i) => (
          <li key={i} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="line-clamp-2 text-[15px] font-medium leading-5 text-app-primary-800">
                {line.name}
              </p>
              {line.note ? (
                <p className="text-[13px] leading-[18px] text-app-neutral-600">{line.note}</p>
              ) : null}
            </div>
            <p className="shrink-0 text-[15px] font-medium leading-5 text-app-primary-800">
              {line.price}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-auto flex items-end justify-between gap-3">
        <div className="shrink-0">
          <p className={LABEL}>Total</p>
          <p className="whitespace-nowrap text-[18px] font-bold leading-6 text-app-primary-800">
            {view.amount}
          </p>
        </div>
        {/* How it was paid, in words (no gateway logos: boss, 2026-12-22), then what it was and where it stands. */}
        <div className="flex min-w-0 flex-col items-end gap-1.5">
          <p className="flex max-w-full items-center gap-1 text-[12px] leading-4 text-app-neutral-600">
            <Wallet className="h-3.5 w-3.5 shrink-0 text-app-primary-400" aria-hidden />
            <span className="truncate">
              {PLAIN_METHODS.has(view.method) ? (
                view.methodLabel
              ) : (
                <>
                  Paid via{' '}
                  <span className="font-semibold text-app-primary-800">{view.methodLabel}</span>
                </>
              )}
            </span>
          </p>
          {/* The two chips go one under the other where they don't fit beside the total (320 px phones). */}
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className={clsx(CHIP, 'border-app-primary-200 text-app-primary-700')}>
              {view.kindLabel}
            </span>
            {view.status ? (
              <span
                className={clsx(
                  CHIP,
                  'gap-1.5',
                  (STATUS_TONE[view.status.key] ?? STATUS_TONE.placed).chip,
                )}
              >
                <span
                  className={clsx(
                    'h-1.5 w-1.5 rounded-full',
                    (STATUS_TONE[view.status.key] ?? STATUS_TONE.placed).dot,
                  )}
                  aria-hidden
                />
                {view.status.label}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

const LABEL = 'text-[11px] leading-4 text-app-neutral-500';
const CHIP =
  'inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-[4px] border px-2 font-raleway text-[12px] font-medium leading-[14px]';
/** Shown as they are, without "Paid via". */
const PLAIN_METHODS = new Set(['free', 'test', 'voucher']);
/**
 * Status colours from the app palette (boss, 2026-12-22): waiting = gold, under way = blue, done = green,
 * cancelled = red. The words stay dark so they read on the cream card; the dot and the tint carry the colour.
 */
const STATUS_TONE: Record<string, { chip: string; dot: string }> = {
  PENDING: {
    chip: 'border-app-accent-500 bg-app-accent-100 text-app-primary-800',
    dot: 'bg-app-accent-500',
  },
  placed: {
    chip: 'border-app-accent-500 bg-app-accent-100 text-app-primary-800',
    dot: 'bg-app-accent-500',
  },
  CONFIRMED: {
    chip: 'border-app-secondary-300 bg-app-secondary-100 text-app-secondary-500',
    dot: 'bg-app-secondary-400',
  },
  in_transit: {
    chip: 'border-app-secondary-300 bg-app-secondary-100 text-app-secondary-500',
    dot: 'bg-app-secondary-400',
  },
  // Subscription plans.
  ACTIVE: {
    chip: 'border-app-secondary-300 bg-app-secondary-100 text-app-secondary-500',
    dot: 'bg-app-secondary-400',
  },
  EXPIRED: {
    chip: 'border-app-neutral-400 bg-app-neutral-200 text-app-neutral-700',
    dot: 'bg-app-neutral-500',
  },
  COMPLETED: {
    chip: 'border-app-green/60 bg-app-green/10 text-app-neutral-700',
    dot: 'bg-app-green',
  },
  delivered: {
    chip: 'border-app-green/60 bg-app-green/10 text-app-neutral-700',
    dot: 'bg-app-green',
  },
  CANCELLED: {
    chip: 'border-app-angry-500/50 bg-app-angry-100 text-app-angry-500',
    dot: 'bg-app-angry-500',
  },
};
const VALUE = 'font-raleway text-[12px] font-semibold leading-[18px] text-app-primary-800';

/** Copies an id (to send to support). Shows a tick for two seconds. */
function CopyId({ value, label }: { value: string; label: string }) {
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
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-app-primary-800"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
    </button>
  );
}
