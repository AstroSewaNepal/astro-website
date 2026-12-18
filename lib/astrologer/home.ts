// Astrologer Home, as the app's AstrologerHomeScreen (ap src/screens/AstrologerRole/Home).

import { clockTime, formatMinutes, type Consultation } from '@/lib/booking/consultations';
import { shortDate } from '@/lib/booking/subscriptions';
import { freeChatLabel } from '@/lib/booking/free-chat';

/** GET /astrologer-details/availability/:userId. Only isBookingEnabled is used (the app's "Schedule" switch). */
export type BookingAvailability = {
  chatAvailable?: boolean;
  callAvailable?: boolean;
  isBookingEnabled: boolean;
};

export const availabilityPath = (userId: string) =>
  `/astrologer-details/availability/${encodeURIComponent(userId)}`;
export const availabilityKey = (userId: string) => ['astrologer', 'availability', userId] as const;

/** PATCH { isBookingEnabled }: clients can (or can't) book this astrologer's packages. */
export const TOGGLE_BOOKING_PATH = '/astrologer-details/toggle-booking-availability';

/** The switch can only be turned on with at least one package and one working day (the app's overlay toast). */
export const BOOKING_REQUIREMENTS_MESSAGE =
  'You need to create at least 1 package, and set schedule for at least one day of the week';

export function canTurnOnBooking(
  packages: { packages?: unknown[] | null } | undefined,
  workingHours: { schedule?: unknown[] | null } | undefined,
): boolean {
  return (packages?.packages?.length ?? 0) > 0 && (workingHours?.schedule?.length ?? 0) > 0;
}

/** Links to what is still missing before bookings can be turned on (packages and/or working hours). */
export function setupLinks(
  packages: { packages?: unknown[] | null } | undefined,
  workingHours: { schedule?: unknown[] | null } | undefined,
): { href: string; label: string }[] {
  const links = [];
  if ((packages?.packages?.length ?? 0) === 0)
    links.push({ href: '/astrologer/packages', label: 'Manage Packages' });
  if ((workingHours?.schedule?.length ?? 0) === 0)
    links.push({ href: '/astrologer/schedule', label: 'Set working hours' });
  return links;
}

export const ownPackagesPath = (userId: string) =>
  `/astrologers/${encodeURIComponent(userId)}/packages`;
export const ownWorkingHoursPath = (userId: string) =>
  `/astrologers/${encodeURIComponent(userId)}/working-hours`;

/** GET /connection-schedule-search/:astrologerUserId items: the same booking, seen from the astrologer's side. */
export type AstrologerBooking = Consultation & {
  user?: {
    _id?: string;
    fullName?: string | null;
    profilePicture?: { url?: string | null; thumbnail?: { url?: string | null } | null } | null;
    isPendingDeletion?: boolean;
  } | null;
};

/** The app's Home list: the first page (10) of upcoming bookings, soonest first. */
export const upcomingBookingsPath = (userId: string) =>
  `/connection-schedule-search/${encodeURIComponent(userId)}?status=Upcoming&sortBy=scheduledStartAt&sortOrder=ASC`;
export const upcomingBookingsKey = (userId: string) =>
  ['astrologer', 'upcoming-bookings', userId] as const;

/** The client on a booking; hidden once their account is being deleted (the app's "Astro Sewa User"). */
export function clientShown(b: AstrologerBooking): { name: string; photo: string | null } {
  if (b.user?.isPendingDeletion) return { name: 'Astro Sewa User', photo: null };
  return {
    name: b.user?.fullName?.trim() || 'Client',
    photo: b.user?.profilePicture?.thumbnail?.url || b.user?.profilePicture?.url || null,
  };
}

/** The card's lines, as the app: "30 minutes consultation" ("5 minutes chat" for a free chat), day, time. */
export function bookingLines(
  b: AstrologerBooking,
): { icon: 'video' | 'chat' | 'date' | 'time'; text: string }[] {
  const free = !!b.isFreeConsultation;
  return [
    {
      icon: free ? 'chat' : 'video',
      text: `${formatMinutes(b.package?.consultationMinutes ?? 0)} ${free ? 'chat' : 'consultation'}`,
    },
    { icon: 'date', text: shortDate(b.scheduledStartAt) },
    { icon: 'time', text: `${clockTime(b.scheduledStartAt)}-${clockTime(b.scheduledEndAt)}` },
  ];
}

/**
 * "Free · 5 min" for a free chat, "Included in Plan" for a session of a subscription, else nothing (the app shows
 * no price on the astrologer's cards).
 */
export function bookingChip(b: AstrologerBooking): string | null {
  if (b.isFreeConsultation) return freeChatLabel(b.package?.consultationMinutes);
  return b.package?.packageType === 'Subscription' ? 'Included in Plan' : null;
}

/** GET /free-consultation/astrologer/me. */
export type AstrologerFreeChat = {
  /** The feature is on for the server; false = hide all free chat UI. */
  featureEnabled: boolean;
  /** An admin allows this astrologer to give free chats right now. */
  allowed: boolean;
  /** An admin allowed it at some point: Settings shows the switch (greyed out while not allowed). */
  everAllowed: boolean;
  /** The astrologer's own switch. */
  enabled: boolean;
  /** Show the one-time "free chat is on for you" banner on Home. */
  noticePending: boolean;
  minutes: number;
};

export const ASTROLOGER_FREE_CHAT_PATH = '/free-consultation/astrologer/me';
export const ASTROLOGER_FREE_CHAT_NOTICE_SEEN_PATH = '/free-consultation/astrologer/me/notice-seen';
export const astrologerFreeChatKey = (userId: string) =>
  ['astrologer', 'free-chat', userId] as const;

/** The go-live page (doc 18), opened by the Live card's Start. */
export const ASTROLOGER_LIVE_PATH = '/astrologer/live';
