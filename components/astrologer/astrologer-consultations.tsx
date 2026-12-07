'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { CalendarDays, Clock3, Loader2, MessageCircle, Search, Video, X } from 'lucide-react';
import clsx from 'clsx';

import { ChatIcon, KundaliReportIcon } from '@/components/account/app-icons';
import { PillTabs } from '@/components/booking/pill-tabs';
import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import {
  CardAvatar,
  CardLine,
  actionsClass,
  cardClass,
  chipClass,
  detailsClass,
  linesClass,
  outlineButton,
  solidButton,
} from '@/components/booking/consultation-card-parts';
import { EmptyState } from '@/components/shared/empty-state';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useRefreshOnBookingNews } from '@/hooks/use-booking-news';
import {
  ASTROLOGER_CONSULTATION_TABS,
  astrologerConsultationsPath,
  type AstrologerConsultationTab,
} from '@/lib/astrologer/consultations';
import {
  bookingChip,
  bookingLines,
  clientShown,
  type AstrologerBooking,
} from '@/lib/astrologer/home';
import { PAGE_LIMIT, searchPath, type SortOption } from '@/lib/booking/consultations';
import { chatPath } from '@/lib/chat/messages';

const SEARCH_DELAY_MS = 400;
/** Both tabs are history: latest first (the app sorts Cancelled oldest first; newest is what an astrologer looks for). */
const DEFAULT_SORT: SortOption = 'start_time_desc';

/**
 * The astrologer's My Consultations (the app's "Chat History"): their Completed and Cancelled sessions with the
 * client's name, length, day and time; search by client name, sort and a date range as on the client's list. Each
 * card has the app's Kundali Report and Chat buttons: Chat opens the whole history with that client (it did nothing
 * in the app), Kundali Report does nothing yet, as in the app.
 */
export function AstrologerConsultations({ initialTab }: { initialTab: AstrologerConsultationTab }) {
  const backend = useBackendClient();
  // Booking news (a reschedule, cancellation, new booking) refreshes the bookings shown here.
  useRefreshOnBookingNews();
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const [tab, setTab] = useState(initialTab);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<SortFilter>({ sort: DEFAULT_SORT, from: '', to: '' });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  const switchTab = (next: AstrologerConsultationTab) => {
    setTab(next);
    // Keeps the tab on refresh; the history API skips a server render.
    window.history.replaceState(null, '', astrologerConsultationsPath(next));
  };

  const { sort, from, to } = filters;
  const filtered = sort !== DEFAULT_SORT || !!from || !!to;
  const list = useInfiniteQuery({
    queryKey: ['consultations', 'astrologer', userId, tab, search, sort, from, to],
    queryFn: ({ pageParam }) =>
      backend.get<AstrologerBooking[]>(
        searchPath(userId!, { tab, page: pageParam, search, sort, from, to }),
      ),
    initialPageParam: 1,
    getNextPageParam: (last, all) =>
      Array.isArray(last) && last.length === PAGE_LIMIT ? all.length + 1 : undefined,
    enabled: !!userId,
    placeholderData: keepPreviousData,
  });
  const items = useMemo(
    () => (list.data?.pages ?? []).flatMap(p => (Array.isArray(p) ? p : [])),
    [list.data],
  );

  // Infinite scroll, as the client's list.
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

  const loading = !userId || list.isPending;

  return (
    <div className="flex w-full min-w-0 flex-col">
      <h1 className="mb-4 text-[28px] font-normal text-primary lg:text-[34px]">My Consultations</h1>

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:border-b lg:border-app-primary-400/50 lg:pb-5">
        <div className="flex items-center gap-2 lg:order-2 lg:ml-auto">
          <label className="relative block min-w-0 flex-1 lg:w-[380px] lg:flex-none">
            <span className="sr-only">Search by client name</span>
            <input
              type="search"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="Search"
              enterKeyHint="search"
              className="h-[48px] w-full rounded-full border border-app-primary-400 bg-transparent pl-5 pr-12 font-app text-[16px] text-app-primary-900 outline-none focus:border-primary lg:h-11 lg:border-primary lg:bg-app-secondary"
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
            defaultSort={DEFAULT_SORT}
            active={filtered}
            onApply={setFilters}
          />
        </div>

        <PillTabs
          tabs={ASTROLOGER_CONSULTATION_TABS}
          active={tab}
          onChange={switchTab}
          label="Consultations"
          splitOnDesktop
          className="lg:order-1"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : list.isError ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your consultations.</p>
          <button
            type="button"
            onClick={() => void list.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={
            search
              ? 'No consultations match your search'
              : filtered
                ? 'No consultations match these filters'
                : 'No Consultation Found'
          }
          description={
            tab === 'cancelled'
              ? 'Cancelled consultations will appear here.'
              : 'Your completed consultations will appear here.'
          }
        />
      ) : (
        <ul className="grid gap-4 lg:gap-3">
          {items.map(b => (
            <li key={b._id}>
              <PastBookingCard booking={b} />
            </li>
          ))}
        </ul>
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
    </div>
  );
}

const icons = { video: Video, chat: MessageCircle, date: CalendarDays, time: Clock3 } as const;

/** A past session: the client, length, day, time, the free chat chip and its buttons (the app's SuccessCard). */
function PastBookingCard({ booking: b }: { booking: AstrologerBooking }) {
  const { name, photo } = clientShown(b);
  const chip = bookingChip(b);
  return (
    <article className={cardClass}>
      <div className={detailsClass}>
        <CardAvatar name={name} photo={photo} href={null} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="mb-1 truncate font-app text-[16px] font-semibold leading-[22px] text-primary">
            {name}
          </span>
          <div className={linesClass}>
            {bookingLines(b).map(line => (
              <CardLine key={line.icon} icon={icons[line.icon]}>
                {line.text}
              </CardLine>
            ))}
          </div>
          {chip ? (
            <span className={clsx(chipClass, 'mt-1 self-start text-[12px] lg:text-[13px]')}>
              {chip}
            </span>
          ) : null}
        </div>
      </div>
      <div className={actionsClass}>
        {/* Nothing behind it yet (the app's button does nothing either). */}
        <button type="button" className={outlineButton}>
          <KundaliReportIcon className="h-[18px] w-[18px]" />
          Kundali Report
        </button>
        <Link href={chatPath(b._id, 'astrologer')} className={solidButton}>
          <ChatIcon className="h-[18px] w-[18px]" />
          Chat
        </Link>
      </div>
    </article>
  );
}
