'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { CalendarDays, Clock3, Loader2, MessageCircle, Search, Video, X } from 'lucide-react';
import clsx from 'clsx';

import { ChatIcon, KundaliReportIcon } from '@/components/account/app-icons';
import { BookingCard, NoticeBar, type Notice } from '@/components/astrologer/astrologer-home';
import { PillTabs } from '@/components/booking/pill-tabs';
import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import {
  nameClass,
  CardAvatar,
  Sep,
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
  ASTROLOGER_SESSION_TABS,
  astrologerConsultationsPath,
  astrologerPlansPath,
  soldPlanLeft,
  soldPlanState,
  type AstrologerConsultationTab,
  type AstrologerSessionTab,
  type SoldPlan,
} from '@/lib/astrologer/consultations';
import {
  bookingChip,
  bookingLines,
  clientShown,
  upcomingBookingsKey,
  type AstrologerBooking,
} from '@/lib/astrologer/home';
import {
  CONSULTATION_GROUPS,
  type ConsultationGroup,
  PAGE_LIMIT,
  PLAN_VIEWS,
  priceChip,
  searchPath,
  type PlanView,
  type SortOption,
} from '@/lib/booking/consultations';
import { planLabel } from '@/lib/booking/packages';
import {
  arrangePlans,
  paidLabel,
  PLAN_DEFAULT_SORT,
  PLAN_SORT_OPTIONS,
  shortDate,
  type PlanSort,
} from '@/lib/booking/subscriptions';
import { chatPath } from '@/lib/chat/messages';
import { useHeaderSearch } from '@/lib/header-search';

const SEARCH_DELAY_MS = 400;
/** Upcoming: soonest first; Completed is history: latest first (as the client's list). */
const defaultSort = (tab: AstrologerConsultationTab): SortOption =>
  tab === 'upcoming' ? 'start_time_asc' : 'start_time_desc';

/**
 * The astrologer's My Consultations (the app's "Chat History"): their Upcoming and Completed sessions (boss,
 * 2026-12-18: Upcoming took Cancelled's place) with the client's name, length, day and time; search by client name,
 * sort and a date range as on the client's list. An upcoming session is Home's card (Reschedule + Chat). A completed
 * one has the app's Kundali Report and Chat buttons: Chat opens the whole history with that client (it did nothing
 * in the app), Kundali Report does nothing yet, as in the app.
 */
export function AstrologerConsultations({
  initialTab,
  initialPlans = 'active',
}: {
  initialTab: AstrologerConsultationTab;
  initialPlans?: PlanView;
}) {
  const backend = useBackendClient();
  // Booking news (a reschedule, cancellation, new booking) refreshes the bookings shown here.
  useRefreshOnBookingNews();
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const [tab, setTab] = useState(initialTab);
  const [planView, setPlanView] = useState<PlanView>(initialPlans);
  const [searchText, setSearchText] = useState('');
  useHeaderSearch(searchText, setSearchText, 'Search by client name');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<SortFilter>({
    sort: defaultSort(initialTab),
    from: '',
    to: '',
  });
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Per Session reopens on the switch last used there.
  const [lastSession, setLastSession] = useState<AstrologerSessionTab>(
    initialTab === 'subscriptions' ? 'upcoming' : initialTab,
  );
  const group: ConsultationGroup = tab === 'subscriptions' ? 'subscription' : 'session';

  const switchTab = (next: AstrologerConsultationTab) => {
    setTab(next);
    setNotice(null);
    if (next !== 'subscriptions') {
      setLastSession(next);
      // Each tab opens in its own order unless the astrologer picked one.
      setFilters(f =>
        f.sort === defaultSort(lastSession) ? { ...f, sort: defaultSort(next) } : f,
      );
    }
    // Keeps the tab on refresh; the history API skips a server render.
    window.history.replaceState(null, '', astrologerConsultationsPath(next, planView));
  };
  const switchPlanView = (next: PlanView) => {
    setPlanView(next);
    window.history.replaceState(null, '', astrologerConsultationsPath(tab, next));
  };

  // Subscriptions tab: plans bought from this astrologer (they had no way to see them before).
  const onPlans = tab === 'subscriptions';
  const listTab = onPlans ? null : tab;
  const plans = useQuery({
    queryKey: ['consultations', 'astrologer', userId, 'plans', planView],
    queryFn: () => backend.get<SoldPlan[]>(astrologerPlansPath(planView)),
    enabled: !!userId && onPlans,
  });
  // The plans route has no search: filter the loaded plans by client name, like the app does. The filter button
  // sorts them and keeps a purchase date range (boss, 2026-12-18).
  const [planFilters, setPlanFilters] = useState<SortFilter<PlanSort>>({
    sort: PLAN_DEFAULT_SORT,
    from: '',
    to: '',
  });
  const planFiltered =
    planFilters.sort !== PLAN_DEFAULT_SORT || !!planFilters.from || !!planFilters.to;
  const shownPlans = arrangePlans(
    (onPlans && Array.isArray(plans.data) ? plans.data : []).filter(
      p => !search || (p.client?.fullName ?? '').toLowerCase().includes(search.toLowerCase()),
    ),
    planFilters,
    p => p.client?.fullName ?? '',
  );

  const { sort, from, to } = filters;
  const filtered = sort !== defaultSort(tab) || !!from || !!to;
  const list = useInfiniteQuery({
    queryKey: ['consultations', 'astrologer', userId, listTab, search, sort, from, to],
    queryFn: ({ pageParam }) =>
      backend.get<AstrologerBooking[]>(
        searchPath(userId!, { tab: listTab!, page: pageParam, search, sort, from, to }),
      ),
    initialPageParam: 1,
    getNextPageParam: (last, all) =>
      Array.isArray(last) && last.length === PAGE_LIMIT ? all.length + 1 : undefined,
    enabled: !!userId && !!listTab,
    placeholderData: keepPreviousData,
  });
  // keepPreviousData would show the last tab's sessions on Subscriptions: it has none of its own.
  const items = useMemo(
    () => (listTab ? (list.data?.pages ?? []).flatMap(p => (Array.isArray(p) ? p : [])) : []),
    [list.data, listTab],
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

  const loading = !userId || (onPlans ? plans.isPending : list.isPending);
  const failed = onPlans ? plans.isError : list.isError;
  const empty = onPlans ? shownPlans.length === 0 : items.length === 0;

  // Phones: the header's magnifier searches (every tab); the box shows from desktop up.
  const searchBox = (
    <label className="relative block min-w-0 flex-1 max-lg:hidden lg:w-[380px] lg:flex-none">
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
  );

  return (
    <div className="flex w-full min-w-0 flex-col">
      {/* Phones: the sort button sits by the title (the search is the header's magnifier), so no row of its own. */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-normal text-primary lg:text-[34px]">My Consultations</h1>
        <div className="lg:hidden">
          {onPlans ? (
            <SortSheet<PlanSort>
              value={planFilters}
              defaultSort={PLAN_DEFAULT_SORT}
              options={PLAN_SORT_OPTIONS}
              active={planFiltered}
              onApply={setPlanFilters}
            />
          ) : (
            <SortSheet
              value={filters}
              defaultSort={defaultSort(tab)}
              active={filtered}
              onApply={setFilters}
            />
          )}
        </div>
      </div>

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-y-3 lg:border-b lg:border-app-primary-400/50 lg:pb-5">
        {/* Phones: the group's own switch under the main tabs; desktop: the search box, the switch (and sort) on the
            right. */}
        <div className="order-2 flex min-w-0 items-center gap-3 lg:ml-auto lg:[&>label]:w-[220px] xl:[&>label]:w-[300px]">
          {searchBox}
          {onPlans ? (
            <>
              <PillTabs
                tabs={PLAN_VIEWS}
                active={planView}
                onChange={switchPlanView}
                label="Plans"
                className="w-full sm:w-[300px] lg:w-[260px] lg:p-1"
              />
              <div className="max-lg:hidden">
                <SortSheet<PlanSort>
                  value={planFilters}
                  defaultSort={PLAN_DEFAULT_SORT}
                  options={PLAN_SORT_OPTIONS}
                  active={planFiltered}
                  onApply={setPlanFilters}
                />
              </div>
            </>
          ) : (
            <>
              <PillTabs
                tabs={ASTROLOGER_SESSION_TABS}
                active={tab as AstrologerSessionTab}
                onChange={switchTab}
                label="Sessions"
                className="w-full sm:w-[300px] lg:w-[260px] lg:p-1"
              />
              <div className="max-lg:hidden">
                <SortSheet
                  value={filters}
                  defaultSort={defaultSort(tab)}
                  active={filtered}
                  onApply={setFilters}
                />
              </div>
            </>
          )}
        </div>

        <PillTabs
          tabs={CONSULTATION_GROUPS}
          active={group}
          onChange={next => switchTab(next === 'subscription' ? 'subscriptions' : lastSession)}
          label="Consultations"
          splitOnDesktop
          className="lg:order-1"
        />
      </div>

      {notice ? (
        <div className="mb-3">
          <NoticeBar notice={notice} onClose={() => setNotice(null)} />
        </div>
      ) : null}
      {loading ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : failed ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your consultations.</p>
          <button
            type="button"
            onClick={() => void (onPlans ? plans.refetch() : list.refetch())}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : empty && onPlans ? (
        <EmptyState
          title={
            search || planFiltered
              ? 'No plans match your search'
              : planView === 'ended'
                ? 'No Ended Subscriptions'
                : 'No Active Subscriptions'
          }
          description={
            planView === 'ended'
              ? 'Plans that are used up or expired will appear here.'
              : 'When a client buys one of your subscription plans, it will appear here.'
          }
        />
      ) : empty ? (
        <EmptyState
          title={
            search
              ? 'No consultations match your search'
              : filtered
                ? 'No consultations match these filters'
                : 'No Consultation Found'
          }
          description={
            tab === 'upcoming'
              ? 'Confirmed upcoming consultations will appear here.'
              : 'Your completed consultations will appear here.'
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:gap-3">
          {shownPlans.map(p => (
            <li key={p.id} className="min-w-0">
              <SoldPlanCard plan={p} />
            </li>
          ))}
          {items.map(b => (
            <li key={b._id}>
              {tab === 'upcoming' ? (
                <BookingCard
                  booking={b}
                  onNotice={setNotice}
                  onCancelled={() => {
                    setNotice({ tone: 'ok', text: 'Free chat cancelled' });
                    void queryClient.invalidateQueries({
                      queryKey: ['consultations', 'astrologer'],
                    });
                    if (userId) {
                      void queryClient.invalidateQueries({ queryKey: upcomingBookingsKey(userId) });
                    }
                  }}
                />
              ) : (
                <PastBookingCard booking={b} />
              )}
            </li>
          ))}
        </ul>
      )}

      <div ref={end} aria-hidden />
      {isFetchingNextPage ? (
        <div className="flex justify-center py-6" role="status" aria-label="Loading more">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : listTab && hasNextPage ? (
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

/** A past session: the client, length, day, time with the price / free chat chip, and its buttons (the app's SuccessCard). */
function PastBookingCard({ booking: b }: { booking: AstrologerBooking }) {
  const { name, photo } = clientShown(b);
  // Free chats: "Free · 5 min"; paid sessions: their price, "NPR 850 / paid", like the client's card (Rabin, 2026-12-17).
  const chip = bookingChip(b) ?? (priceChip(b.package) || null);
  return (
    <article className={cardClass}>
      <div className={detailsClass}>
        <CardAvatar name={name} photo={photo} href={null} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={nameClass}>{name}</span>
          <div className={linesClass}>
            {bookingLines(b).map(line =>
              // The chip sits beside the time, like the plan card's beside "1 of 12 used" (Rabin, 2026-12-17).
              line.icon === 'time' && chip ? (
                <div
                  key={line.icon}
                  className="flex flex-wrap items-center justify-between gap-2 lg:justify-start"
                >
                  <CardLine icon={icons[line.icon]}>{line.text}</CardLine>
                  <span className={clsx(chipClass, '-my-1 text-[12px] lg:my-0 lg:text-[13px]')}>
                    {chip}
                  </span>
                </div>
              ) : (
                <CardLine key={line.icon} icon={icons[line.icon]}>
                  {line.text}
                </CardLine>
              ),
            )}
          </div>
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

/**
 * A plan a client bought from this astrologer: who, what (sessions x minutes, plan length, end date), how much is used
 * and paid (chip beside the count, like the client's card). Bottom row: the chat history with this client (solid, CEO,
 * 2026-12-16; greyed out before any booking) and where the plan stands. Sessions are booked by the client.
 */
function SoldPlanCard({ plan: p }: { plan: SoldPlan }) {
  const name = p.client?.fullName?.trim() || 'Client';
  const photo = p.client?.profilePicture?.thumbnail?.url || p.client?.profilePicture?.url || null;
  const state = soldPlanState(p);
  const left = soldPlanLeft(p);
  const sessions = `${p.plan.totalConsultations} ${p.plan.totalConsultations === 1 ? 'session' : 'sessions'}`;
  return (
    <article className={cardClass}>
      <div className={detailsClass}>
        <CardAvatar name={name} photo={photo} href={null} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={nameClass}>{name}</span>
          <div className={linesClass}>
            <CardLine icon={Video}>
              {sessions}
              <Sep />
              {p.plan.consultationMinutes} min
            </CardLine>
            <CardLine icon={CalendarDays}>
              {planLabel(p.plan.durationMonths)}
              <Sep />
              Ends {shortDate(p.endAt)}
            </CardLine>
            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-start">
              <CardLine icon={Clock3}>
                {p.usedConsultations} of {p.totalConsultations} used
              </CardLine>
              {p.amountPaid ? (
                <span className={clsx(chipClass, '-my-1 text-[12px] lg:my-0 lg:text-[13px]')}>
                  {paidLabel(p.amountPaid)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <div className={clsx(actionsClass, 'items-center')}>
        {p.chatBookingId ? (
          <Link href={chatPath(p.chatBookingId, 'astrologer')} className={solidButton}>
            <ChatIcon className="h-[18px] w-[18px]" />
            Chat
          </Link>
        ) : (
          <button type="button" disabled className={outlineButton}>
            <ChatIcon className="h-[18px] w-[18px]" />
            No chats yet
          </button>
        )}
        <div className="flex flex-1 flex-col items-end gap-0.5">
          <span
            className={clsx(
              'rounded-full px-3 py-0.5 font-app text-[13px] font-semibold',
              state.tone === 'active'
                ? 'bg-app-green/10 text-app-green'
                : 'bg-app-neutral-200 text-app-neutral-700',
            )}
          >
            {state.label}
          </span>
          {left ? (
            <span className="text-right font-app text-[12px] leading-4 text-app-neutral-600">
              {left}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
