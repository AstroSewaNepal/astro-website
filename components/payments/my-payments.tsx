'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import {
  Check,
  Copy,
  CreditCard,
  EllipsisVertical,
  Loader2,
  PackageSearch,
  Search,
  X,
} from 'lucide-react';
import clsx from 'clsx';

import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  TRANSACTION_FILTERS,
  type Transaction,
  type TransactionFilter,
  type TransactionKind,
  type TransactionsPage,
  type TransactionView,
  nextTransactionsPage,
  transactionTime,
  transactionView,
  transactionsPath,
} from '@/lib/payments/transactions';
import { DesignBack } from '@/components/remedies/remedy-design-header';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';
import { EmptyState } from '@/components/shared/empty-state';
import { REMEDIES_PATH, moneyLabel } from '@/lib/remedies/catalogue';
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
        .map(t => ({ id: t.id, tx: t, view: transactionView(t) }))
        .filter(
          (c): c is { id: string; tx: Transaction; view: TransactionView } => c.view !== null,
        ),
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

  // Phones and tablets, the design ("Transaction History"): two pills. Remedies = the remedy orders; Consultations =
  // every other payment (consultations, gifts, live calls).
  const onRemedies = type === 'remedy';
  const pill = (active: boolean) =>
    clsx(
      'flex h-[43px] min-w-0 flex-1 items-center justify-center rounded-[20px] text-[20px] font-medium leading-[27px] transition-colors max-[359px]:text-[16px] lg:h-9 lg:text-[16px]',
      active ? 'bg-app-primary-800 text-[#FFFAE6]' : 'text-app-primary-800',
    );
  const shown = cards.filter(c => onRemedies || c.view.kind !== 'remedy');

  return (
    <div className="flex w-full flex-col">
      {/* Phones and tablets: the design's cream top row, pinned; the site header is hidden there (hasOwnTop). */}
      <div className="sticky top-0 z-30 -mx-4 -mt-2 mb-[21px] flex items-center gap-3 bg-[#FFFAE6] px-5 pb-5 pt-3 lg:hidden">
        <DesignBack href={onRemedies ? REMEDIES_PATH : '/client'} />
        <p
          aria-hidden
          className="min-w-0 flex-1 truncate text-center text-[24px] font-bold leading-[33px] text-app-primary-800 max-[359px]:text-[20px]"
        >
          Transaction History
        </p>
        <span aria-hidden className="w-6 shrink-0" />
      </div>
      <div
        role="tablist"
        aria-label="Payments"
        className="mx-1 mb-3 flex gap-3 rounded-[40px] border border-[#BE7B71] bg-[#FFFAE6] p-3 lg:order-2 lg:mx-0 lg:mb-4 lg:max-w-[420px] lg:gap-2 lg:p-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!onRemedies}
          onClick={() => setFilters(f => ({ ...f, sort: 'all' }))}
          className={pill(!onRemedies)}
        >
          Consultations
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={onRemedies}
          onClick={() => setFilters(f => ({ ...f, sort: 'remedy' }))}
          className={pill(onRemedies)}
        >
          Remedies
        </button>
      </div>

      <h1 className="mb-4 text-[28px] font-normal text-primary max-lg:sr-only lg:order-1 lg:text-[34px]">
        My Payments
      </h1>

      <div className="mb-4 flex items-center justify-end gap-2 max-lg:hidden lg:order-2 lg:-mt-[76px] lg:ml-auto">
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

      <div className="lg:order-3">
        {list.isPending ? (
          <DesignLoading
            text={
              onRemedies
                ? 'Please wait while we retrieve your remedy order.'
                : 'Please wait while we retrieve your payments.'
            }
          />
        ) : list.isError ? (
          <DesignError onRetry={() => void list.refetch()} />
        ) : shown.length === 0 ? (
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
                'grid grid-cols-1 gap-3 max-lg:mx-1 lg:grid-cols-2 xl:grid-cols-3',
                list.isPlaceholderData && 'opacity-60',
              )}
            >
              {shown.map(({ id, tx, view }) => (
                <li key={id}>
                  {view.kind === 'remedy' && tx.remedy ? (
                    <OrderCard id={id} tx={tx} className="h-full" />
                  ) : (
                    <PaymentCard id={id} view={view} />
                  )}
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
    </div>
  );
}

const ORDER_STATUS: Record<string, string> = {
  placed: 'Processing',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  CANCELLED: 'Cancelled',
};

/** "Jun 29, 2026 | 4:04 PM" */
function orderTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} | ${time}`;
}

/**
 * A remedy order on phones and tablets, the design's card (Figma "Transaction History"): the order id and when it
 * was placed, each item with its price, the total and where the order stands. The three dots copy the order id or
 * the payment's own id (the one support looks up; Rabin, 2026-12-13).
 */
function OrderCard({ id, tx, className }: { id: string; tx: Transaction; className?: string }) {
  const order = tx.remedy;
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!order) return null;
  const items = Array.isArray(order.items) ? order.items : [];
  const currency = items[0]?.currency ?? 'NPR';
  const delivery = order.totalDeliveryCharge ?? 0;
  const total = items.reduce((sum, i) => sum + i.discountedPrice * i.quantity, 0) + delivery;
  const status = order.status ?? 'placed';
  const copy = (label: string, value: string) => {
    setMenu(false);
    void navigator.clipboard
      ?.writeText(value)
      .then(() => setCopied(label))
      .catch(() => {});
  };
  const small = 'font-raleway text-[12px] leading-[14px]';
  const line = 'h-px bg-[#BE7B71]/50';
  return (
    <article
      className={clsx(
        'flex flex-col gap-2.5 rounded-[16px] border border-[#BE7B71] bg-[#FFFAE6] p-3 shadow-[2px_2px_8px_rgba(0,0,0,0.25)]',
        className,
      )}
    >
      <div className="relative flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={clsx(small, 'text-[#7F7F7F]')}>Order ID</span>
          <span className={clsx(small, 'truncate font-medium text-app-primary-800')}>
            {order.trackingNumber || '-'}
          </span>
        </div>
        <div className="flex min-w-0 flex-[1.3] flex-col gap-1">
          <span className={clsx(small, 'text-[#7F7F7F]')}>Date &amp; Time</span>
          <span className={clsx(small, 'truncate font-medium text-app-primary-800')}>
            {orderTime(tx.createdAt)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMenu(m => !m)}
          aria-haspopup="menu"
          aria-expanded={menu}
          aria-label="Order options"
          className="-m-2 flex h-10 w-10 shrink-0 items-center justify-center text-app-primary-800"
        >
          <EllipsisVertical className="h-6 w-6" strokeWidth={2} aria-hidden />
        </button>
        {menu ? (
          <>
            <button
              type="button"
              aria-label="Close"
              tabIndex={-1}
              onClick={() => setMenu(false)}
              className="fixed inset-0 z-40 cursor-default"
            />
            <div
              role="menu"
              className="absolute right-0 top-8 z-50 flex min-w-[190px] flex-col rounded-[12px] border border-[#BE7B71] bg-[#FFFAE6] py-1 shadow-[2px_2px_8px_rgba(0,0,0,0.25)]"
            >
              {order.trackingNumber ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => copy('Order ID copied', order.trackingNumber as string)}
                  className="flex items-center gap-2 px-3 py-2.5 text-left font-raleway text-[14px] leading-4 text-app-primary-800"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  Copy Order ID
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                onClick={() => copy('Transaction ID copied', id)}
                className="flex items-center gap-2 px-3 py-2.5 text-left font-raleway text-[14px] leading-4 text-app-primary-800"
              >
                <Copy className="h-4 w-4" aria-hidden />
                Copy Transaction ID
              </button>
            </div>
          </>
        ) : null}
        {copied ? (
          <span
            role="status"
            className="absolute right-0 top-8 z-50 rounded-md bg-[#1C1C1C] px-2 py-1 text-[12px] text-white"
          >
            {copied}
          </span>
        ) : null}
      </div>
      <div aria-hidden className={line} />
      <ul className="flex flex-col gap-3">
        {items.map((item, i) => (
          <li
            key={i}
            className="flex items-start justify-between gap-3 text-[16px] font-semibold leading-[22px]"
          >
            <span className="min-w-0 text-[#333333]">
              {item.name}
              {item.quantity > 1 ? <span className="text-[#7F7F7F]"> x{item.quantity}</span> : null}
            </span>
            <span className="shrink-0 text-app-primary-800">
              {moneyLabel(item.currency, item.discountedPrice * item.quantity)}
            </span>
          </li>
        ))}
        {delivery > 0 ? (
          <li className="flex items-start justify-between gap-3 text-[16px] font-semibold leading-[22px]">
            <span className="text-[#333333]">Delivery Charge</span>
            <span className="shrink-0 text-app-primary-800">{moneyLabel(currency, delivery)}</span>
          </li>
        ) : null}
      </ul>
      <div aria-hidden className={line} />
      <div className="mt-auto flex items-end justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[14px] font-medium leading-[19px] text-[#7F7F7F]">Total</span>
          <span className="text-[20px] font-bold leading-[27px] text-app-primary-800">
            {moneyLabel(currency, total)}
          </span>
        </div>
        <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[4px] border border-app-primary-800 bg-[#F8F3DF] px-2 font-raleway text-[12px] font-medium leading-[14px] text-app-primary-800">
          <PackageSearch className="h-3 w-3" strokeWidth={2} aria-hidden />
          {ORDER_STATUS[status] ?? status}
        </span>
      </div>
    </article>
  );
}

/**
 * `id` is the payment's own id: the same "Transaction ID" the astrologer sees on the earning, and what support looks
 * up. The app's card doesn't show it (web only, asked by Rabin 2026-12-13).
 */
function PaymentCard({ id, view }: { id: string; view: TransactionView }) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-[16px] border border-[#BE7B71] bg-[#FFFAE6] p-3 font-app shadow-[2px_2px_8px_rgba(0,0,0,0.25)]">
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
