'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import * as SwitchPrimitives from '@radix-ui/react-switch';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CalendarDays } from 'lucide-react';
import clsx from 'clsx';

import {
  ChatIcon,
  ClockIcon,
  CrossCircleIcon,
  EventsIcon,
  ThreeDotsIcon,
  VideoCameraIcon,
} from '@/components/astrologers/app-card-icons';
import { AstroChakraImage } from '@/components/images';
import { CancelFreeChatDialog } from '@/components/booking/cancel-free-chat-dialog';
import {
  nameClass,
  actionsClass,
  buttonIcon,
  CardAvatar,
  CardLine,
  cardClass,
  chipClass,
  detailsClass,
  linesClass,
  outlineButton,
  solidButton,
} from '@/components/booking/consultation-card-parts';
import { HomeScreenBanner } from '@/components/pwa/home-screen-banner';
import { PushBanner } from '@/components/pwa/push-banner';
import { EmptyState } from '@/components/shared/empty-state';
import { useHostLive } from '@/components/live/live-host-provider';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useHeaderSearch } from '@/lib/header-search';
import { useRefreshOnBookingNews } from '@/hooks/use-booking-news';
import {
  ASTROLOGER_FREE_CHAT_NOTICE_SEEN_PATH,
  ASTROLOGER_FREE_CHAT_PATH,
  astrologerFreeChatKey,
  availabilityKey,
  availabilityPath,
  BOOKING_REQUIREMENTS_MESSAGE,
  bookingChip,
  bookingLines,
  canTurnOnBooking,
  setupLinks,
  clientShown,
  ASTROLOGER_LIVE_PATH,
  ownPackagesPath,
  ownWorkingHoursPath,
  TOGGLE_BOOKING_PATH,
  upcomingBookingsKey,
  upcomingBookingsPath,
  type AstrologerBooking,
  type AstrologerFreeChat,
  type BookingAvailability,
} from '@/lib/astrologer/home';
import { astrologerConsultationsPath } from '@/lib/astrologer/consultations';
import { clockTime, isInProgress } from '@/lib/booking/consultations';
import { astrologerReschedulePath } from '@/lib/booking/reschedule';
import { chatPath } from '@/lib/chat/messages';
import { shortDate } from '@/lib/booking/subscriptions';

import { BroadcastIcon, CalendarDuotoneIcon, CallIcon, PlayIcon } from './home-icons';

export type Notice = {
  tone: 'ok' | 'error' | 'info';
  title?: string;
  text: string;
  links?: { href: string; label: string }[];
};

// Phones: the app's h4-semibold in Raleway (16/22, maroon).
const sectionTitle =
  'font-raleway text-[16px] font-semibold text-app-primary-800 max-lg:leading-[22px] lg:font-app lg:text-[24px] lg:font-bold lg:text-app-primary-900';

/** "View All": the app's body-m-medium (14/20) in maroon, 2 px in from the edge, as on the client Home. */
const viewAll =
  'shrink-0 whitespace-nowrap pr-0.5 font-app text-[14px] font-medium leading-5 text-app-primary-800 underline-offset-2 hover:underline lg:text-[15px]';

/**
 * Astrologer Home, as the app's AstrologerHomeScreen: free chat notice, the Schedule / Connect Now / Live cards, and
 * the upcoming consultations. Phones copy the app; desktop adds a welcome banner and roomier cards.
 */
export function AstrologerHome({ firstName }: { firstName?: string }) {
  const backend = useBackendClient();
  // A stream running in this tab (it shows in the small window here): the Live card opens it again.
  const liveNow = useHostLive();
  // Booking news (a reschedule, cancellation, new booking) refreshes the bookings shown here.
  useRefreshOnBookingNews();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const userId = session?.user?.id ?? '';
  const [notice, setNotice] = useState<Notice | null>(null);
  // Boss, 2026-12-18: the header search here finds the upcoming consultations by client name (worded like the
  // client's Consultations tab), not astrologers or the quick links.
  const [searchText, setSearchText] = useState('');
  useHeaderSearch(searchText, setSearchText, 'Search consultations');

  // Success notes go away on their own, like the app's toasts; problems stay until closed.
  useEffect(() => {
    if (notice?.tone !== 'ok') return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const availability = useQuery({
    queryKey: availabilityKey(userId),
    queryFn: () => backend.get<BookingAvailability>(availabilityPath(userId)),
    enabled: !!userId,
  });
  const packages = useQuery({
    queryKey: ['astrologer', 'own-packages', userId],
    queryFn: () => backend.get<{ packages?: unknown[] }>(ownPackagesPath(userId)),
    enabled: !!userId,
  });
  const workingHours = useQuery({
    queryKey: ['astrologer', 'own-working-hours', userId],
    queryFn: () => backend.get<{ schedule?: unknown[] }>(ownWorkingHoursPath(userId)),
    enabled: !!userId,
  });
  const bookings = useQuery({
    queryKey: upcomingBookingsKey(userId),
    queryFn: () => backend.get<AstrologerBooking[]>(upcomingBookingsPath(userId)),
    enabled: !!userId,
    // The app re-reads the list whenever the screen comes back into view.
    refetchOnWindowFocus: true,
  });

  const toggle = useMutation({
    mutationFn: (isBookingEnabled: boolean) =>
      backend.patch(TOGGLE_BOOKING_PATH, { isBookingEnabled }),
    onMutate: async isBookingEnabled => {
      const key = availabilityKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<BookingAvailability>(key);
      queryClient.setQueryData<BookingAvailability>(key, old => ({
        ...(old ?? {}),
        isBookingEnabled,
      }));
      return { before };
    },
    onError: (error, _on, context) => {
      queryClient.setQueryData(availabilityKey(userId), context?.before);
      setNotice({
        tone: 'error',
        title: 'Error',
        text: error.message || 'Could not update booking availability. Please try again.',
      });
    },
    onSuccess: () => {
      setNotice({ tone: 'ok', text: 'Booking availability updated successfully' });
      void queryClient.invalidateQueries({ queryKey: availabilityKey(userId) });
    },
  });

  const bookingOn = !!availability.data?.isBookingEnabled;
  const setupKnown = packages.isSuccess && workingHours.isSuccess;
  const onBookingSwitch = (next: boolean) => {
    // Turning bookings on needs a package and working hours (the app's overlay toast).
    if (next && !canTurnOnBooking(packages.data, workingHours.data)) {
      setNotice({
        tone: 'error',
        title: 'Error',
        text: BOOKING_REQUIREMENTS_MESSAGE,
        links: setupLinks(packages.data, workingHours.data),
      });
      return;
    }
    toggle.mutate(next);
  };

  const allUpcoming = bookings.data ?? [];
  const next = allUpcoming[0];
  const query = searchText.trim().toLowerCase();
  const upcoming = query
    ? allUpcoming.filter(b => clientShown(b).name.toLowerCase().includes(query))
    : allUpcoming;

  return (
    // `data-paper-cream`: the app's Home has a cream base under its paper (see AccountShell).
    // Phones: the app's own gaps (16 under the banners, 24 under the cards, 16 under the heading).
    // The page fills the screen down to the tab bar (204px = header, the shell's padding and the bar), so an empty
    // list can sit in the middle of what is left, as the app's does.
    <div
      data-paper-cream
      className="flex w-full flex-col max-lg:min-h-[calc(100dvh-204px-env(safe-area-inset-bottom))] max-lg:pt-2 lg:gap-9"
    >
      <AstrologerHero firstName={firstName} next={next} bookingOn={bookingOn} />

      <div className="flex flex-col gap-4 empty:hidden max-lg:mb-4">
        <FreeChatOnBanner userId={userId} />
        <HomeScreenBanner kind="astrologer" />
        <PushBanner kind="astrologer" />
      </div>

      <section aria-label="Availability" className="max-lg:mb-6">
        <div className="flex gap-[5px] lg:grid lg:grid-cols-3 lg:gap-5">
          <ControlCard
            icon={<CalendarDuotoneIcon className="h-3.5 w-3.5 lg:h-6 lg:w-6" />}
            title="Schedule"
            note={bookingOn ? 'Clients can book your packages.' : 'New bookings are paused.'}
          >
            <OnOffSwitch
              label="Bookings"
              checked={bookingOn}
              disabled={!userId || availability.isPending || toggle.isPending || !setupKnown}
              onChange={onBookingSwitch}
            />
          </ControlCard>
          {/* As in the app: no feature behind Connect Now yet, so it stays off and greyed out. */}
          <ControlCard
            icon={<CallIcon className="h-3.5 w-3.5 lg:h-6 lg:w-6" />}
            title="Connect Now"
            note="Instant calls without a booking are not available yet."
            disabled
          >
            <OnOffSwitch label="Connect Now" checked={false} disabled onChange={() => {}} />
          </ControlCard>
          <ControlCard
            icon={<BroadcastIcon className="h-3.5 w-3.5 lg:h-6 lg:w-6" />}
            title="Live"
            note="Go live and take paid calls from viewers."
            live
          >
            {/* A neat pill sized to its label, play icon first, where the other cards have their switch (boss,
                2026-12-17: the full-width bar with "Start" squeezed left looked odd). */}
            <Link
              href={ASTROLOGER_LIVE_PATH}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-app-primary-800 px-4 py-1 font-app text-[14px] font-semibold text-app-secondary transition-colors hover:bg-app-primary-900 max-lg:leading-5 lg:gap-2 lg:px-6 lg:py-2.5 lg:font-raleway lg:text-[15px]"
            >
              {/* Phones: the app's button, "Start" then its 11px play icon 4px away (Rabin, 2026-12-18: "Go Live"
                  did not fit the narrow card). Desktop: play icon first, "Go Live". */}
              <PlayIcon className="h-[11px] w-[11px] max-lg:order-last max-lg:ml-1" />
              <span className="lg:hidden">{liveNow ? 'Open' : 'Start'}</span>
              <span className="max-lg:hidden">{liveNow ? 'Open Live' : 'Go Live'}</span>
            </Link>
          </ControlCard>
        </div>
        {notice ? <NoticeBar notice={notice} onClose={() => setNotice(null)} /> : null}
        {bookingOn ? (
          // The web can't ring like the app: a call rings only while a page of the site is open (doc 22).
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-app-primary-50 px-3 py-2 font-app text-[14px] text-app-primary-900 lg:mt-4">
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span>
              Please keep AstroSewa open around your consultation times. On the web, a client&apos;s
              call will ring only while a page of the site is open.
            </span>
          </p>
        ) : null}
      </section>

      <section className="max-lg:flex max-lg:flex-1 max-lg:flex-col">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className={clsx(sectionTitle, 'min-w-0')}>Upcoming Consultations</h2>
          {/* Boss, 2026-12-18: opens the Consultations tab on Upcoming. Styled as the client Home's "View All". */}
          <Link href={astrologerConsultationsPath()} className={viewAll}>
            View All
          </Link>
        </div>
        {bookings.isPending ? (
          <BookingSkeleton />
        ) : bookings.isError ? (
          <div className="py-10 text-center font-app text-[16px] text-app-primary-900">
            <p>We could not load your consultations.</p>
            <button
              type="button"
              onClick={() => void bookings.refetch()}
              className="mt-2 text-primary underline"
            >
              Try again
            </button>
          </div>
        ) : upcoming.length ? (
          <ul className="flex flex-col gap-2 lg:gap-3">
            {upcoming.map(b => (
              <li key={b._id}>
                <BookingCard
                  booking={b}
                  onNotice={setNotice}
                  onCancelled={() => {
                    setNotice({ tone: 'ok', text: 'Free chat cancelled' });
                    void queryClient.invalidateQueries({ queryKey: upcomingBookingsKey(userId) });
                  }}
                />
              </li>
            ))}
          </ul>
        ) : query && allUpcoming.length ? (
          <EmptyState
            title="No consultations match your search"
            description="Try a different client name."
            className="max-lg:flex-1 max-lg:justify-center max-lg:pb-0 max-lg:pt-[62px] max-lg:[&>p]:text-[20px] max-lg:[&>p]:text-balance max-lg:[&>p]:leading-[26px]"
          />
        ) : (
          <EmptyState
            title="No upcoming consultations"
            description="Confirmed upcoming consultations will appear here."
            // Phones: centred in the room under the heading (62px = the shell's padding above the tab bar, which
            // the app's list does not have), both texts the app's 20/26.
            className="max-lg:flex-1 max-lg:justify-center max-lg:pb-0 max-lg:pt-[62px] max-lg:[&>p]:text-[20px] max-lg:[&>p]:text-balance max-lg:[&>p]:leading-[26px]"
          />
        )}
      </section>
    </div>
  );
}

/** Desktop greeting: the brand banner, with the next consultation and whether bookings are open. */
function AstrologerHero({
  firstName,
  next,
  bookingOn,
}: {
  firstName?: string;
  next: AstrologerBooking | undefined;
  bookingOn: boolean;
}) {
  return (
    <section className="relative hidden overflow-hidden rounded-[28px] bg-gradient-to-br from-[#8c1517] via-app-primary-800 to-[#3f0506] px-10 py-9 text-white shadow-[0_24px_50px_-28px_rgba(63,5,6,0.9)] lg:block xl:px-12">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 top-1/2 h-[340px] w-[340px] -translate-y-1/2 bg-app-accent-400 opacity-20 [mask-repeat:no-repeat] [mask-size:contain] motion-safe:animate-[spin_120s_linear_infinite]"
        style={{ maskImage: `url(${AstroChakraImage.src})` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-app-accent-400/10 blur-3xl"
      />
      <div className="relative flex max-w-[620px] flex-col gap-4">
        <p className="inline-flex self-start rounded-full bg-white/10 px-3 py-1 font-app text-[13px] font-semibold tracking-wide text-app-accent-400">
          Welcome back
        </p>
        <h1 className="font-app text-[38px] font-bold leading-tight">
          {firstName ? `Namaste, ${firstName}` : 'Namaste'}
        </h1>
        <div className="flex flex-wrap gap-3 font-app text-[15px]">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
            <span
              className={clsx(
                'h-2.5 w-2.5 rounded-full',
                bookingOn ? 'bg-app-green' : 'bg-app-neutral-400',
              )}
              aria-hidden
            />
            {bookingOn ? 'Taking bookings' : 'Bookings paused'}
          </span>
          {next ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
              <CalendarDays className="h-4 w-4 text-app-accent-400" aria-hidden />
              Next: {clientShown(next).name}, {shortDate(next.scheduledStartAt)} at{' '}
              {clockTime(next.scheduledStartAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
              <CalendarDays className="h-4 w-4 text-app-accent-400" aria-hidden />
              No consultations booked yet
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/** The app's FilterCard: icon + title, divider, then the control. Desktop: a roomier card with a short note. */
function ControlCard({
  icon,
  title,
  note,
  live,
  disabled,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  live?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={clsx(
        'flex min-w-0 flex-1 flex-col items-center gap-4 rounded-[20px] border border-app-primary-400 bg-app-secondary px-1 py-3',
        'lg:items-stretch lg:gap-3 lg:rounded-[22px] lg:border-app-primary-100 lg:p-5 lg:shadow-[0_10px_26px_-20px_rgba(92,56,23,0.6)]',
        disabled && 'opacity-45',
      )}
    >
      <div
        className={clsx(
          'flex min-w-0 max-w-full items-center gap-2 lg:gap-3',
          live ? 'text-app-angry-500' : 'text-primary',
        )}
      >
        <span className="contents lg:flex lg:h-11 lg:w-11 lg:shrink-0 lg:items-center lg:justify-center lg:rounded-full lg:bg-current/10">
          {icon}
        </span>
        <span className="truncate font-raleway text-[12px] font-bold max-lg:leading-5 lg:font-app lg:text-[19px]">
          {title}
        </span>
      </div>
      <hr className="w-full border-dashed border-app-primary-400 lg:hidden" />
      <p className="hidden font-app text-[14px] leading-snug text-app-neutral-600 lg:block">
        {note}
      </p>
      <div className="lg:mt-auto">{children}</div>
    </div>
  );
}

/** The app's Switch with its ON / OFF label. */
function OnOffSwitch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-1 lg:gap-2">
      <SwitchPrimitives.Root
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        // The app's Switch: a 50 x 28 track, the 22px knob 4px in when off and 26px in when on; greyed out when
        // it can't be used (its neutral400 track, neutral600 knob).
        className="inline-flex h-7 w-[50px] shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-primary-800 focus-visible:ring-offset-2 disabled:cursor-not-allowed data-[state=checked]:bg-app-primary-800 data-[state=unchecked]:bg-app-neutral-300 disabled:bg-app-neutral-400!"
      >
        <SwitchPrimitives.Thumb className="block h-[22px] w-[22px] rounded-full transition-transform data-[state=checked]:translate-x-[26px] data-[state=unchecked]:translate-x-1 data-[state=checked]:bg-app-secondary data-[state=unchecked]:bg-app-neutral-200 data-[disabled]:data-[state=unchecked]:bg-app-neutral-600" />
      </SwitchPrimitives.Root>
      <span className="font-app text-[12px] text-app-primary-400 max-lg:leading-4 lg:text-[14px] lg:font-semibold lg:text-app-primary-600">
        {checked ? 'ON' : 'OFF'}
      </span>
    </div>
  );
}

export function NoticeBar({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <p
      role={notice.tone === 'error' ? 'alert' : 'status'}
      className={clsx(
        'mt-3 flex items-start gap-2 rounded-xl px-3 py-2 font-app text-[14px] lg:text-[15px]',
        notice.tone === 'ok' && 'bg-app-green/10 text-app-neutral-800',
        notice.tone === 'error' && 'bg-app-primary-50 text-app-primary-900',
        notice.tone === 'info' && 'bg-app-accent-100 text-app-primary-900',
      )}
    >
      <span className="flex-1">
        {notice.title ? <b>{notice.title}. </b> : null}
        {notice.text}
        {notice.links?.length ? (
          <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
            {notice.links.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className="font-semibold text-primary underline"
              >
                {link.label}
              </Link>
            ))}
          </span>
        ) : null}
      </span>
      <button type="button" aria-label="Dismiss" onClick={onClose} className="px-1">
        ×
      </button>
    </p>
  );
}

/** The app's SuccessCard on astrologer Home: the client, length, day, time; Reschedule (Cancel for a free chat) + Chat. */
export function BookingCard({
  booking: b,
  onNotice,
  onCancelled,
}: {
  booking: AstrologerBooking;
  onNotice: (notice: Notice) => void;
  onCancelled: () => void;
}) {
  const backend = useBackendClient();
  const router = useRouter();
  const { name, photo } = clientShown(b);
  // The app hides the card's buttons once the client's account is being deleted.
  const gone = !!b.user?.isPendingDeletion;
  const free = !!b.isFreeConsultation;
  const chip = bookingChip(b);
  const lines = bookingLines(b);
  const icons = {
    video: VideoCameraIcon,
    chat: ChatIcon,
    date: EventsIcon,
    time: ClockIcon,
  } as const;
  const [cancelling, setCancelling] = useState(false);
  const cancel = useMutation({
    mutationFn: () => backend.patch(`/connection-schedule/${encodeURIComponent(b._id)}/cancel`, {}),
    onSuccess: () => {
      setCancelling(false);
      onCancelled();
    },
  });

  return (
    <article className={cardClass}>
      <div className={detailsClass}>
        <CardAvatar name={name} photo={photo} href={null} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start gap-2">
            <span className={clsx(nameClass, 'flex-1')}>{name}</span>
            {/* The app's ⋮ in the corner (16px, maroon); it does nothing there either. */}
            <ThreeDotsIcon className="h-4 w-4 shrink-0 text-app-primary-800 lg:hidden" />
          </div>
          <div className={linesClass}>
            {lines.map((line, i) =>
              i === lines.length - 1 && chip ? (
                <div
                  key={line.icon}
                  className="flex flex-wrap items-end justify-between gap-x-2 gap-y-4 lg:contents"
                >
                  <CardLine icon={icons[line.icon]}>{line.text}</CardLine>
                  {/* The app's badge: 14/20 semibold in a 28px pill, its foot level with the last line. Where
                      the app would lay it over the text on a narrow phone, it drops to its own row here. */}
                  <span className={clsx(chipClass, '-mt-3 py-1! text-[14px] leading-5 lg:hidden')}>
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
          {chip ? (
            <span className={clsx(chipClass, 'mt-1 hidden self-start text-[13px] lg:inline-flex')}>
              {chip}
            </span>
          ) : null}
        </div>
      </div>

      {gone ? null : (
        <div className={actionsClass}>
          {free ? (
            <button
              type="button"
              onClick={() => {
                if (isInProgress(b, new Date()) || new Date() >= new Date(b.scheduledStartAt)) {
                  onNotice({
                    tone: 'error',
                    title: 'Could not cancel the free chat',
                    text: "A free chat can't be cancelled once it has started.",
                  });
                  return;
                }
                cancel.reset();
                setCancelling(true);
              }}
              className={outlineButton}
            >
              <CrossCircleIcon className="h-3.5 w-3.5 shrink-0" />
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                // The app's rule: not while the session is running (the backend allows it, the app doesn't).
                if (isInProgress(b, new Date())) {
                  onNotice({
                    tone: 'error',
                    title: 'Could not reschedule',
                    text: 'You cannot reschedule during the scheduled consultation time.',
                  });
                  return;
                }
                router.push(astrologerReschedulePath(b._id));
              }}
              className={outlineButton}
            >
              <EventsIcon className={buttonIcon} />
              Reschedule
            </button>
          )}
          <Link href={chatPath(b._id, 'astrologer')} className={solidButton}>
            <ChatIcon className={buttonIcon} />
            Chat
          </Link>
        </div>
      )}

      {free ? (
        <CancelFreeChatDialog
          open={cancelling}
          busy={cancel.isPending}
          when={`${shortDate(b.scheduledStartAt)}, ${clockTime(b.scheduledStartAt)}`}
          message={`The free chat with ${name} on ${shortDate(b.scheduledStartAt)}, ${clockTime(b.scheduledStartAt)} will be cancelled. They will be told.`}
          error={cancel.error ? cancel.error.message || 'Please try again.' : null}
          onClose={() => setCancelling(false)}
          onConfirm={() => cancel.mutate()}
        />
      ) : null}
    </article>
  );
}

/**
 * The app's FreeChatEnabledBanner: shown once after an admin turns free chat on for this astrologer. The text opens
 * Settings (where the switch is), X just closes it; either way the server forgets it, so it stays gone in the app too.
 */
function FreeChatOnBanner({ userId }: { userId: string }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const freeChat = useQuery({
    queryKey: astrologerFreeChatKey(userId),
    queryFn: () => backend.get<AstrologerFreeChat>(ASTROLOGER_FREE_CHAT_PATH),
    enabled: !!userId,
    refetchOnWindowFocus: true,
  });
  if (!freeChat.data?.noticePending) return null;

  const dismiss = () => {
    queryClient.setQueryData<AstrologerFreeChat>(astrologerFreeChatKey(userId), old =>
      old ? { ...old, noticePending: false } : old,
    );
    backend.post(ASTROLOGER_FREE_CHAT_NOTICE_SEEN_PATH).catch(() => {
      // Shows again on the next visit; harmless.
    });
  };

  return (
    // The app's banner: 16 x 12 padding, 12 between the parts, a 22px chat icon, 14/20 medium text, a 16px cross.
    <div className="flex items-center gap-3 rounded-lg bg-app-primary-800 px-4 py-3 text-app-neutral-100">
      <ChatIcon className="h-[22px] w-[22px] shrink-0" />
      <Link
        href="/astrologer/settings"
        onClick={dismiss}
        className="min-w-0 flex-1 font-app text-[14px] font-medium leading-5"
      >
        Free {freeChat.data.minutes}-min chat is now on for your account. You can turn it off in{' '}
        <span className="underline underline-offset-2">Settings</span>.
      </Link>
      <button
        type="button"
        aria-label="Close"
        onClick={dismiss}
        className="relative flex shrink-0 items-center justify-center rounded-full after:absolute after:-inset-3"
      >
        <CrossCircleIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

function BookingSkeleton() {
  return (
    <div className="flex flex-col gap-2 lg:gap-3" role="status" aria-label="Loading">
      {[0, 1].map(i => (
        <div
          key={i}
          className="h-[150px] animate-pulse rounded-lg border border-app-primary-100 bg-app-neutral-200 lg:h-[88px] lg:rounded-2xl"
        />
      ))}
    </div>
  );
}
