'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Loader2, Search, X } from 'lucide-react';
import clsx from 'clsx';

import { PinnedTop } from '@/components/account/paper';
import {
  ChatIcon,
  ClockIcon,
  CrossCircleIcon,
  EventsIcon,
  ThreeDotsIcon,
  VideoCameraIcon,
} from '@/components/astrologers/app-card-icons';
import { AstrologerCardMenu } from '@/components/astrologers/astrologer-card-menu';
import { CancelFreeChatDialog } from '@/components/booking/cancel-free-chat-dialog';
import { PillTabs } from '@/components/booking/pill-tabs';
import { WaitingPackages } from '@/components/payments/waiting-packages';
import { SortSheet, type SortFilter } from '@/components/booking/sort-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useRefreshOnBookingNews } from '@/hooks/use-booking-news';
import { profilePath } from '@/lib/astrologers/list';
import {
  CONSULTATION_GROUPS,
  type ConsultationGroup,
  PLAN_VIEWS,
  SESSION_TABS,
  type SessionTab,
  astrologerShown,
  clockTime,
  consultationLines,
  consultationsPath,
  defaultSort,
  isInProgress,
  planFilter,
  priceChip,
  searchPath,
  sessionNumbers,
  PAGE_LIMIT,
  type Consultation,
  type ConsultationTab,
  type PlanView,
} from '@/lib/booking/consultations';
import { FreeChatBanner } from '@/components/booking/free-chat-banner';
import { FREE_CHAT_STATUS_KEY } from '@/lib/booking/free-chat';
import { packagesPath, planLabel, planSchedulePath } from '@/lib/booking/packages';
import { reschedulePath } from '@/lib/booking/reschedule';
import { chatPath } from '@/lib/chat/messages';
import {
  arrangePlans,
  paidLabel,
  PLAN_DEFAULT_SORT,
  PLAN_SORT_OPTIONS,
  planAction,
  shortDate,
  subscriptionNumbers,
  type PlanSort,
  type UserSubscription,
} from '@/lib/booking/subscriptions';
import { EmptyState } from '@/components/shared/empty-state';
import {
  nameClass,
  Sep,
  actionsClass,
  buttonIcon,
  CardAvatar as Avatar,
  CardLine as Line,
  cardClass,
  chipClass,
  detailsClass,
  linesClass,
  outlineButton,
  planRefClass,
  solidButton,
} from '@/components/booking/consultation-card-parts';
import { useHeaderSearch } from '@/lib/header-search';

const SEARCH_DELAY_MS = 400;

/**
 * The app's My Consultations (client): Upcoming and Completed sessions, and the Subscription tab with the plans the
 * buyer owns, Active or Ended. Unlike the app, ended plans don't head the Completed tab (Rabin, 2026-12-12): there
 * they pushed the past chats out of sight, and each session already names its plan.
 */
export function MyConsultations({
  initialTab,
  initialPlans = 'active',
}: {
  initialTab: ConsultationTab;
  initialPlans?: PlanView;
}) {
  const backend = useBackendClient();
  // Booking news (a reschedule, cancellation, new booking) refreshes the bookings shown here.
  useRefreshOnBookingNews();
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const [tab, setTab] = useState<ConsultationTab>(initialTab);
  const [planView, setPlanView] = useState<PlanView>(initialPlans);
  const [searchText, setSearchText] = useState('');
  useHeaderSearch(
    searchText,
    setSearchText,
    tab === 'subscription' ? 'Search by astrologer name' : 'Search consultations',
  );
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<SortFilter>({
    sort: defaultSort(initialTab),
    from: '',
    to: '',
  });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Per Session reopens on the switch last used there.
  const [lastSession, setLastSession] = useState<SessionTab>(
    initialTab === 'subscription' ? 'upcoming' : initialTab,
  );
  const group: ConsultationGroup = tab === 'subscription' ? 'subscription' : 'session';

  const switchTab = (next: ConsultationTab) => {
    setTab(next);
    if (next !== 'subscription') setLastSession(next);
    // Each tab starts on its own default order; the date range stays (the app's handleTabChange).
    setFilters(f => ({ ...f, sort: defaultSort(next) }));
    // Keeps the tab on refresh and on back from a profile; the history API skips a server render.
    window.history.replaceState(null, '', consultationsPath(next, planView));
  };

  const switchPlanView = (next: PlanView) => {
    setPlanView(next);
    window.history.replaceState(null, '', consultationsPath('subscription', next));
  };

  const listTab = tab === 'subscription' ? null : tab;
  const { sort, from, to } = filters;
  const filtered = sort !== defaultSort(tab) || !!from || !!to;
  // The Subscriptions tab sorts and filters its loaded plans itself (boss, 2026-12-18).
  const [planFilters, setPlanFilters] = useState<SortFilter<PlanSort>>({
    sort: PLAN_DEFAULT_SORT,
    from: '',
    to: '',
  });
  const planFiltered =
    planFilters.sort !== PLAN_DEFAULT_SORT || !!planFilters.from || !!planFilters.to;
  const list = useInfiniteQuery({
    queryKey: ['consultations', 'list', userId, listTab, search, sort, from, to],
    queryFn: ({ pageParam }) =>
      backend.get<Consultation[]>(
        searchPath(userId!, { tab: listTab!, page: pageParam, search, sort, from, to }),
      ),
    initialPageParam: 1,
    getNextPageParam: (last, all) =>
      Array.isArray(last) && last.length === PAGE_LIMIT ? all.length + 1 : undefined,
    enabled: !!userId && !!listTab,
    placeholderData: keepPreviousData,
  });

  const filter = planFilter(tab, planView);
  const plans = useQuery({
    queryKey: ['consultations', 'plans', userId, filter],
    queryFn: () =>
      backend.get<UserSubscription[]>(`/consultation-subscriptions/me?status=${filter}`),
    enabled: !!userId && !!filter,
  });
  // Every plan, only to number them ("Subscription #2") the same on each tab, like the app.
  const allPlans = useQuery({
    queryKey: ['consultations', 'plans', userId, 'all'],
    queryFn: () => backend.get<UserSubscription[]>('/consultation-subscriptions/me?limit=100'),
    enabled: !!userId,
  });

  const numbers = useMemo(() => subscriptionNumbers(allPlans.data ?? []), [allPlans.data]);
  const planById = useMemo(
    () => new Map((allPlans.data ?? []).map(p => [p.id, p])),
    [allPlans.data],
  );
  // keepPreviousData would show the last tab's rows on the Subscription tab: it has none of its own.
  const items = useMemo(
    () => (listTab ? (list.data?.pages ?? []).flatMap(p => (Array.isArray(p) ? p : [])) : []),
    [list.data, listTab],
  );
  const ordinals = useMemo(
    () => (listTab ? sessionNumbers(items, listTab, planById) : new Map<string, number>()),
    [items, listTab, planById],
  );
  // Plans have no backend search: filter the loaded ones by astrologer name (the app filters an astrologer's sold
  // plans the same way).
  const shownPlans = arrangePlans(
    (filter && Array.isArray(plans.data) ? plans.data : []).filter(
      p => !search || (p.astrologer?.fullName ?? '').toLowerCase().includes(search.toLowerCase()),
    ),
    planFilters,
    p => p.astrologer?.fullName ?? '',
  );

  // Infinite scroll, as Astro Connect.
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

  const loading =
    !userId || (listTab ? list.isPending : false) || (filter ? plans.isPending : false);
  const failed = (listTab && list.isError) || (filter && plans.isError);
  const empty = !loading && !failed && items.length === 0 && shownPlans.length === 0;

  // Phones: the header's magnifier searches (every tab); the box shows from desktop up.
  const searchBox = (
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
  );

  return (
    <div className="flex w-full flex-col">
      {/* Phones: the title, both switches and the free chat banner stay put and only the list scrolls, like the
          app's screen (its FlatList is the one thing that scrolls there). */}
      <PinnedTop>
        {/* Phones: the sort button sits by the title (the search is the header's magnifier), so no row of its own.
          The app's title row: 42px tall (its round button), 10px above the tabs (important: the phone title rule in
            globals.css sets 12px). */}
        <div className="flex min-h-[42px] items-center justify-between gap-3 max-lg:mb-2.5! lg:mb-4">
          {/* 2px down on phones: Android sets this 28/34 line that much lower than a browser does (measured). */}
          <h1 className="text-[28px] font-normal leading-[34px] text-app-primary-800 max-lg:relative max-lg:top-[2px] lg:text-[34px] lg:leading-normal">
            My Consultations
          </h1>
          <div className="lg:hidden">
            {tab === 'subscription' ? (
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

        <div className="flex flex-col gap-3 lg:mb-5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4 lg:border-b lg:border-app-primary-400/50 lg:pb-5">
          {/* Phones: the group's own switch under the main tabs; desktop: the search box, the switch (and sort) on the
            right. */}
          <div className="order-2 flex min-w-0 items-center gap-3 lg:ml-auto lg:[&>label]:w-[220px] xl:[&>label]:w-[300px]">
            {searchBox}
            {tab === 'subscription' ? (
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
                  tabs={SESSION_TABS}
                  active={tab}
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
            onChange={next => switchTab(next === 'subscription' ? 'subscription' : lastSession)}
            label="Consultations"
            splitOnDesktop
            className="lg:order-1"
          />
        </div>

        <FreeChatBanner className="mt-3 lg:mb-5 lg:mt-0" />
      </PinnedTop>

      {/* The app's list: 16px above the first card (and between cards). */}
      <div className="max-lg:pt-4">
        <WaitingPackages />
        {loading ? (
          <div className="flex justify-center py-20" role="status" aria-label="Loading">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : failed ? (
          <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
            <p>We could not load your consultations.</p>
            <button
              type="button"
              onClick={() => {
                if (listTab) void list.refetch();
                if (filter) void plans.refetch();
              }}
              className="mt-2 text-primary underline"
            >
              Try again
            </button>
          </div>
        ) : empty ? (
          <EmptyState
            title={
              tab === 'subscription'
                ? search || planFiltered
                  ? 'No plans match your search'
                  : planView === 'ended'
                    ? 'No Ended Subscriptions'
                    : 'No Active Subscriptions'
                : search
                  ? 'No consultations match your search'
                  : filtered
                    ? 'No consultations match these filters'
                    : 'No Consultation Found'
            }
            description={
              tab === 'subscription'
                ? planView === 'ended'
                  ? 'Plans that are used up or expired will appear here.'
                  : 'Your active subscription plans will appear here.'
                : 'Consultation history will be available here.'
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-4 lg:gap-3">
            {shownPlans.map(p => (
              <li key={p.id}>
                <PlanCard plan={p} number={numbers.get(p.id) ?? 1} />
              </li>
            ))}
            {items.map(c => (
              <li key={c._id}>
                <ConsultationCard
                  consultation={c}
                  completed={tab === 'completed'}
                  planNumber={c.subscriptionId ? (numbers.get(c.subscriptionId) ?? 1) : null}
                  sessionNumber={ordinals.get(c._id) ?? null}
                />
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
    </div>
  );
}

/**
 * The app's ⋮ in a card's top-right corner (16px, maroon). There it does nothing yet; here it opens the same
 * Report / Block menu as the ⋮ on the astrologer's card and profile.
 */
function CardMenu({ astrologerUserId, name }: { astrologerUserId: string; name: string }) {
  return (
    <AstrologerCardMenu
      astrologerUserId={astrologerUserId}
      name={name}
      // An 8px ring of tap room around the 16px icon, pulled back out of the layout.
      triggerClassName="-m-2 shrink-0 self-start rounded-full p-2 text-app-primary-800 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
    >
      <ThreeDotsIcon className="h-4 w-4" />
    </AstrologerCardMenu>
  );
}

// Under 375px wide the Chat button takes only its text, so "Start Scheduling" keeps one line.
const narrowChat = 'max-[374px]:flex-none max-[374px]:px-3';

/** The app's SubscriptionEntitlementCard. */
function PlanCard({ plan, number }: { plan: UserSubscription; number: number }) {
  const name = plan.astrologer?.fullName?.trim() || 'Astrologer';
  const photo =
    plan.astrologer?.profilePicture?.thumbnail?.url || plan.astrologer?.profilePicture?.url || null;
  const action = planAction(plan);
  const profile = profilePath(plan.astrologerId);
  return (
    <article className={cardClass}>
      <div className={detailsClass}>
        <Avatar name={name} photo={photo} href={profile} tier={plan.astrologer?.tierName} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 gap-2">
            <Link href={profile} className={clsx(nameClass, 'flex-1')}>
              {name}
            </Link>
            <CardMenu astrologerUserId={plan.astrologerId} name={name} />
          </div>
          <div className={linesClass}>
            <Line icon={VideoCameraIcon}>
              Subscription #{number}
              <Sep />
              {plan.plan.consultationMinutes} min consultation
            </Line>
            <Line icon={EventsIcon}>
              {planLabel(plan.plan.durationMonths)}
              <Sep />
              Ends {shortDate(plan.endAt)}
            </Line>
            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-start">
              <Line icon={ClockIcon}>
                {plan.usedConsultations} of {plan.totalConsultations} used
              </Line>
              {plan.amountPaid ? (
                // The app's paid chip: 12/16 bold in a 24px pill, in the last line's row.
                <span className={clsx(chipClass, 'text-[12px] font-bold leading-4 lg:hidden')}>
                  {paidLabel(plan.amountPaid)}
                </span>
              ) : null}
            </div>
          </div>
          {plan.amountPaid ? (
            <span className={clsx(chipClass, 'mt-1 hidden self-start text-[13px] lg:inline-flex')}>
              {paidLabel(plan.amountPaid)}
            </span>
          ) : null}
        </div>
      </div>
      <div className={actionsClass}>
        {/* The chat history with this astrologer, like Completed's Chat (CEO, 2026-12-16); greyed out before any. */}
        {plan.chatBookingId ? (
          <Link href={chatPath(plan.chatBookingId)} className={clsx(outlineButton, narrowChat)}>
            <ChatIcon className={buttonIcon} />
            Chat
          </Link>
        ) : (
          <button type="button" disabled className={clsx(outlineButton, narrowChat)}>
            <ChatIcon className={buttonIcon} />
            <span className="max-[374px]:hidden">No chats yet</span>
            <span className="hidden max-[374px]:inline">Chat</span>
          </button>
        )}
        {action.kind === 'schedule' ? (
          <Link href={planSchedulePath(plan.astrologerId, plan.id)} className={solidButton}>
            <EventsIcon className={buttonIcon} />
            {action.label}
          </Link>
        ) : action.kind === 'bookAgain' ? (
          <Link href={packagesPath(plan.astrologerId, 'subscription')} className={solidButton}>
            <EventsIcon className={buttonIcon} />
            {action.label}
          </Link>
        ) : (
          <button type="button" disabled className={solidButton}>
            <EventsIcon className={buttonIcon} />
            {action.label}
          </button>
        )}
      </div>
    </article>
  );
}

/** The app's SuccessCard on My Consultations (its "reschedule" and "completed" kinds). */
function ConsultationCard({
  consultation: c,
  completed,
  planNumber,
  sessionNumber,
}: {
  consultation: Consultation;
  completed: boolean;
  planNumber: number | null;
  sessionNumber: number | null;
}) {
  const { name, photo, gone } = astrologerShown(c);
  const profile = gone ? null : profilePath(c.astrologerId);
  // The app's "Reschedule Unavailable" toast, shown under the buttons (Cancel Unavailable for a free chat).
  const [rescheduleNotice, setRescheduleNotice] = useState(false);
  // A free chat can't be rescheduled: Cancel (after a confirm) frees it to book another time.
  const free = !!c.isFreeConsultation;
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const cancel = useMutation({
    mutationFn: () => backend.patch(`/connection-schedule/${encodeURIComponent(c._id)}/cancel`, {}),
    onSuccess: () => {
      setCancelling(false);
      void queryClient.invalidateQueries({ queryKey: ['consultations'] });
      // The free chat is open again: Free chat comes back on the astrologers' cards.
      void queryClient.invalidateQueries({ queryKey: FREE_CHAT_STATUS_KEY });
    },
  });
  const chip = sessionNumber ? `Consultation ${sessionNumber}` : priceChip(c.package);
  const lines = consultationLines(c);
  const icons = { video: VideoCameraIcon, date: EventsIcon, time: ClockIcon } as const;

  return (
    <article className={cardClass}>
      <div className={detailsClass}>
        <Avatar
          name={name}
          photo={photo}
          href={profile}
          tier={gone ? null : c.astrologer?.tierName}
        />
        <div className="@container flex min-w-0 flex-1 flex-col gap-1">
          {profile ? (
            <div className="flex min-w-0 gap-2">
              <Link href={profile} className={clsx(nameClass, 'flex-1')}>
                {name}
              </Link>
              <CardMenu astrologerUserId={c.astrologerId} name={name} />
            </div>
          ) : (
            <span className={nameClass}>{name}</span>
          )}
          {planNumber ? <span className={planRefClass}>Subscription #{planNumber}</span> : null}
          <div className={linesClass}>
            {lines.map((line, i) =>
              // Phones: the chip shares the last (short) line, so it adds no row and never narrows the long first
              // line ("30 minutes consultation"). The app pins its chip to the lines' bottom-right corner, where a
              // long last line runs under it; here it is part of the row, so the two can't overlap.
              i === lines.length - 1 && chip ? (
                <div
                  key={line.icon}
                  className={clsx(
                    'flex flex-wrap items-center justify-between gap-x-2 gap-y-1 lg:contents',
                    // Room for the app's 28px price chip beside the line: bottom edges level, on one row.
                    !sessionNumber && '@min-[240px]:flex-nowrap @min-[240px]:items-end',
                  )}
                >
                  <Line icon={icons[line.icon]}>{line.text}</Line>
                  <span
                    className={clsx(
                      chipClass,
                      'ml-auto lg:hidden',
                      sessionNumber
                        ? // The app's "Consultation 3": 10/14 in a 20px pill.
                          '-my-0.5 px-2 py-[3px] text-[10px] leading-[14px]'
                        : // The app's price chip: 14/20 in a 28px pill (12px where the card is narrow).
                          '-my-1 text-[12px] leading-4 @min-[240px]:-mt-3 @min-[240px]:mb-0 @min-[240px]:text-[14px] @min-[240px]:leading-5',
                    )}
                  >
                    {chip}
                  </span>
                </div>
              ) : (
                <Line key={line.icon} icon={icons[line.icon]}>
                  {line.text}
                </Line>
              ),
            )}
          </div>
          {/* Desktop: under the lines (Figma). */}
          {chip ? (
            <span
              className={clsx(
                chipClass,
                'mt-1 hidden self-start lg:inline-flex',
                sessionNumber ? 'text-[11px]' : 'text-[13px]',
              )}
            >
              {chip}
            </span>
          ) : null}
        </div>
      </div>

      {gone ? null : (
        <div className={actionsClass}>
          {completed ? (
            <>
              {/* The whole history with this astrologer; Leave a Review is in the chat's ended bar (2026-12-07). */}
              <Link href={chatPath(c._id)} className={outlineButton}>
                <ChatIcon className={buttonIcon} />
                Chat
              </Link>
              <Link
                href={packagesPath(
                  c.astrologerId,
                  c.subscriptionId ? 'subscription' : 'perSession',
                )}
                className={solidButton}
              >
                <EventsIcon className={buttonIcon} />
                Book Again
              </Link>
            </>
          ) : (
            <>
              {free ? (
                isInProgress(c, new Date()) ? (
                  <button
                    type="button"
                    onClick={() => setRescheduleNotice(true)}
                    className={clsx(outlineButton, 'opacity-50')}
                  >
                    <CrossCircleIcon className="h-3.5 w-3.5 shrink-0" />
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      cancel.reset();
                      setCancelling(true);
                    }}
                    className={outlineButton}
                  >
                    <CrossCircleIcon className="h-3.5 w-3.5 shrink-0" />
                    Cancel
                  </button>
                )
              ) : isInProgress(c, new Date()) ? (
                <button
                  type="button"
                  onClick={() => setRescheduleNotice(true)}
                  className={clsx(outlineButton, 'opacity-50')}
                >
                  <EventsIcon className={buttonIcon} />
                  Reschedule
                </button>
              ) : (
                <Link href={reschedulePath(c.astrologerId, c._id)} className={outlineButton}>
                  <EventsIcon className={buttonIcon} />
                  Reschedule
                </Link>
              )}
              <Link href={chatPath(c._id)} className={solidButton}>
                <ChatIcon className={buttonIcon} />
                Chat
              </Link>
            </>
          )}
        </div>
      )}
      {rescheduleNotice ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl lg:mt-0 lg:basis-full bg-app-primary-50 px-3 py-2 font-app text-[14px] text-app-primary-900"
        >
          <span className="flex-1">
            {free ? (
              <>
                <b>Cancel Unavailable.</b> You cannot cancel during the scheduled consultation time.
              </>
            ) : (
              <>
                <b>Reschedule Unavailable.</b> You cannot reschedule during the scheduled
                consultation time.
              </>
            )}
          </span>
          <button type="button" aria-label="Dismiss" onClick={() => setRescheduleNotice(false)}>
            ×
          </button>
        </p>
      ) : null}
      {free ? (
        <CancelFreeChatDialog
          open={cancelling}
          busy={cancel.isPending}
          when={`${shortDate(c.scheduledStartAt)}, ${clockTime(c.scheduledStartAt)}`}
          error={cancel.error ? cancel.error.message || 'Please try again.' : null}
          onClose={() => setCancelling(false)}
          onConfirm={() => cancel.mutate()}
        />
      ) : null}
    </article>
  );
}
